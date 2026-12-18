import { beforeEach, describe, expect, it, vi } from "vitest";
import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

const sdk = vi.hoisted(() => ({ send: vi.fn(), sign: vi.fn() }));
vi.mock("@aws-sdk/client-s3", async (importOriginal) => {
  const original = await importOriginal<typeof import("@aws-sdk/client-s3")>();
  return { ...original, S3Client: class { send = sdk.send; } };
});
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: sdk.sign }));
import { deleteProfilePhotoObject, finalizeUpload, readDocument, signDownload, signUpload, writeProfilePhoto } from "@/lib/storage";

const doc = { stagingKey: "staging/case/file", objectKey: "documents/case/file", mimeType: "application/pdf", size: 100 };
beforeEach(() => {
  vi.clearAllMocks();
  for (const name of ["R2_ACCOUNT_ID", "R2_BUCKET_NAME", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]) vi.stubEnv(name, "test-only");
  sdk.sign.mockResolvedValue("https://storage.example.test/signed");
});

describe("private R2 storage boundary", () => {
  it("writes account photos privately and deletes only the specified object", async () => {
    sdk.send.mockResolvedValue({});
    const body = new Uint8Array([137, 80, 78, 71]);
    await writeProfilePhoto("profiles/account/new-photo", "image/png", body);
    const command = sdk.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({ Key: "profiles/account/new-photo", Body: body, ContentType: "image/png", ContentLength: body.byteLength, CacheControl: "private, no-store" });
    expect(command.input).not.toHaveProperty("ACL");
    await deleteProfilePhotoObject("profiles/account/old-photo");
    expect(sdk.send.mock.calls[1][0]).toBeInstanceOf(DeleteObjectCommand);
    expect(sdk.send.mock.calls[1][0].input.Key).toBe("profiles/account/old-photo");
  });
  it("limits upload signatures to the specific key, type, size, and five-minute expiry", async () => {
    await signUpload(doc.stagingKey, doc.mimeType, doc.size);
    const [, command, options] = sdk.sign.mock.calls[0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({ Key: doc.stagingKey, ContentType: doc.mimeType, ContentLength: doc.size });
    expect(options).toEqual({ expiresIn: 300 });
  });
  it("checks file signatures and copies the exact verified version away from the upload URL", async () => {
    sdk.send.mockResolvedValueOnce({ ContentLength: 100, ContentType: "application/pdf", ETag: '"verified-version"' });
    sdk.send.mockResolvedValueOnce({ Body: { transformToByteArray: async () => Buffer.from("%PDF-1.7 sample") } });
    sdk.send.mockResolvedValueOnce({});
    await finalizeUpload(doc);
    const commands = sdk.send.mock.calls.map(([command]) => command);
    expect(commands[0]).toBeInstanceOf(HeadObjectCommand);
    expect(commands[1]).toBeInstanceOf(GetObjectCommand);
    expect(commands[1].input).toMatchObject({ Range: "bytes=0-15", IfMatch: '"verified-version"' });
    expect(commands[2]).toBeInstanceOf(CopyObjectCommand);
    expect(commands[2].input).toMatchObject({ Key: doc.objectKey, CopySourceIfMatch: '"verified-version"' });
    expect(commands[2].input.Key).not.toBe(doc.stagingKey);
  });
  it.each([
    { ContentLength: 101, ContentType: "application/pdf", ETag: "version" },
    { ContentLength: 100, ContentType: "text/html", ETag: "version" },
    { ContentLength: 100, ContentType: "application/pdf" },
  ])("rejects mismatched or unverifiable object metadata", async (head) => {
    sdk.send.mockResolvedValueOnce(head);
    await expect(finalizeUpload(doc)).rejects.toThrow("size or type");
    expect(sdk.send).toHaveBeenCalledTimes(1);
  });
  it("does not promote disguised HTML into the document store", async () => {
    sdk.send.mockResolvedValueOnce({ ContentLength: 100, ContentType: "application/pdf", ETag: "version" });
    sdk.send.mockResolvedValueOnce({ Body: { transformToByteArray: async () => Buffer.from("<!doctype html>") } });
    await expect(finalizeUpload(doc)).rejects.toThrow("contents");
    expect(sdk.send).toHaveBeenCalledTimes(2);
  });
  it("does not accept a copy when the uploaded object changes during validation", async () => {
    sdk.send.mockResolvedValueOnce({ ContentLength: 100, ContentType: "application/pdf", ETag: "version" });
    sdk.send.mockResolvedValueOnce({ Body: { transformToByteArray: async () => Buffer.from("%PDF-1.7") } });
    sdk.send.mockRejectedValueOnce(new Error("PreconditionFailed"));
    await expect(finalizeUpload(doc)).rejects.toThrow("PreconditionFailed");
  });
  it("reads the finalized object for a session-authorized preview", async () => {
    sdk.send.mockResolvedValueOnce({ ContentLength: 100, Body: { transformToWebStream: () => new Blob([new Uint8Array(100)]).stream() } });
    const stream = await readDocument(doc.objectKey, 100);
    expect((await new Response(stream).arrayBuffer()).byteLength).toBe(100);
    expect(sdk.send.mock.calls[0][0].input).toMatchObject({ Key: doc.objectKey });
  });
  it("streams valid files above the buffered-function response limit", async () => {
    const size = 6 * 1024 * 1024;
    sdk.send.mockResolvedValueOnce({ ContentLength: size, Body: { transformToWebStream: () => new Blob([new Uint8Array(size)]).stream() } });
    const stream = await readDocument(doc.objectKey, size);
    expect(stream).toBeInstanceOf(ReadableStream);
    expect((await new Response(stream).arrayBuffer()).byteLength).toBe(size);
  });
  it("rejects unavailable or truncated preview content", async () => {
    sdk.send.mockResolvedValueOnce({});
    await expect(readDocument(doc.objectKey, 100)).rejects.toThrow("unavailable");
    sdk.send.mockResolvedValueOnce({ ContentLength: 50, Body: { transformToWebStream: () => new Blob([new Uint8Array(50)]).stream() } });
    await expect(readDocument(doc.objectKey, 100)).rejects.toThrow("does not match");
  });
  it("preserves the original download filename without allowing header injection", async () => {
    await signDownload(doc.objectKey, "Tenant's ID – final.pdf");
    const [, command] = sdk.sign.mock.calls[0];
    expect(command.input.ResponseContentDisposition).toBe("attachment; filename=\"document\"; filename*=UTF-8''Tenant%27s%20ID%20%E2%80%93%20final.pdf");
  });
  it("uses short-lived attachment downloads with no-store caching", async () => {
    await signDownload(doc.objectKey);
    const [, command, options] = sdk.sign.mock.calls[0];
    expect(command).toBeInstanceOf(GetObjectCommand);
    expect(command.input).toMatchObject({ Key: doc.objectKey, ResponseContentDisposition: "attachment", ResponseCacheControl: "private, no-store" });
    expect(options).toEqual({ expiresIn: 60 });
  });
});
