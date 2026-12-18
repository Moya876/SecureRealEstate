import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, CopyObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requiredEnv } from "./env";
import { maxFileSize } from "./validation";
function storage() {
  return { bucket: requiredEnv("R2_BUCKET_NAME"), client: new S3Client({ region: "auto", endpoint: `https://${requiredEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`, credentials: { accessKeyId: requiredEnv("R2_ACCESS_KEY_ID"), secretAccessKey: requiredEnv("R2_SECRET_ACCESS_KEY") }, requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED" }) };
}
export async function signUpload(key: string, mimeType: string, size: number) {
  const { client, bucket } = storage();
  return getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: mimeType, ContentLength: size }), { expiresIn: 300 });
}
export async function finalizeUpload(doc: { stagingKey: string; objectKey: string; mimeType: string; size: number }) {
  const { client, bucket } = storage();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: doc.stagingKey }));
  if (head.ContentLength !== doc.size || head.ContentLength > maxFileSize || head.ContentType !== doc.mimeType || !head.ETag) throw new Error("File size or type does not match. Upload the file again.");
  const body = await client.send(new GetObjectCommand({ Bucket: bucket, Key: doc.stagingKey, Range: "bytes=0-15", IfMatch: head.ETag }));
  const prefix = Buffer.from(await body.Body!.transformToByteArray());
  const valid = doc.mimeType === "application/pdf" ? prefix.subarray(0, 5).toString() === "%PDF-" : doc.mimeType === "image/png" ? prefix.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : prefix[0] === 255 && prefix[1] === 216 && prefix[2] === 255;
  if (!valid) throw new Error("The contents do not match the selected file type.");
  // Reviewed objects never use a browser-writable upload URL. ETag closes the HEAD/copy race.
  await client.send(new CopyObjectCommand({ Bucket: bucket, Key: doc.objectKey, CopySource: `${bucket}/${doc.stagingKey.split("/").map(encodeURIComponent).join("/")}`, CopySourceIfMatch: head.ETag }));
}
export async function deleteStaging(key: string) {
  const { client, bucket } = storage();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
export async function writeProfilePhoto(key: string, mimeType: string, body: Uint8Array) {
  const { client, bucket } = storage();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: mimeType, ContentLength: body.byteLength, CacheControl: "private, no-store" }));
}
export async function deleteProfilePhotoObject(key: string) {
  const { client, bucket } = storage();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
export async function signDownload(key: string, filename?: string) {
  const encoded = filename && encodeURIComponent(filename).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  const disposition = encoded ? `attachment; filename="document"; filename*=UTF-8''${encoded}` : "attachment";
  const { client, bucket } = storage();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key, ResponseContentDisposition: disposition, ResponseCacheControl: "private, no-store" }), { expiresIn: 60 });
}

// Read through the application so previews use the reviewer's session, not a public storage URL.
export async function readDocument(key: string, expectedSize: number) {
  const { client, bucket } = storage();
  const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!object.Body) throw new Error("Document content is unavailable.");
  if (object.ContentLength !== expectedSize || expectedSize > maxFileSize) {
    await object.Body.transformToWebStream().cancel();
    throw new Error("Document content does not match the uploaded file.");
  }
  // Stream 10 MB evidence without Vercel's buffered-response payload limit.
  return object.Body.transformToWebStream();
}
