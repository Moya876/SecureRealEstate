import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccessError } from "@/lib/policy";

vi.mock("@/lib/http", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/http")>(), apiActor: vi.fn() }));
vi.mock("@/lib/rental", () => ({ documentPreview: vi.fn() }));
import { apiActor } from "@/lib/http";
import { documentPreview } from "@/lib/rental";
import { GET } from "@/app/api/documents/[id]/preview/route";
const actor = { id: "reviewer", name: "Reviewer", email: "reviewer@example.test", emailVerified: true, role: "admin", createdAt: new Date(), updatedAt: new Date() };
const request = () => GET(new Request("http://localhost:3000/api/documents/doc/preview"), { params: Promise.resolve({ id: "doc" }) });
beforeEach(() => { vi.clearAllMocks(); vi.mocked(apiActor).mockResolvedValue(actor); });
describe("reviewer preview HTTP boundary", () => {
  it("streams large evidence with its validated content type and private response headers", async () => {
    const size = 6 * 1024 * 1024;
    vi.mocked(documentPreview).mockResolvedValue({ mimeType: "application/pdf", body: new Blob([new Uint8Array(size)]).stream() });
    const response = await request();
    expect(response.status).toBe(200);
    expect(documentPreview).toHaveBeenCalledWith(actor, "doc");
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'self'");
    expect((await response.arrayBuffer()).byteLength).toBe(size);
  });
  it("refuses requests without a verified session before loading evidence", async () => {
    vi.mocked(apiActor).mockRejectedValue(new AccessError("Sign in with a verified email address."));
    const response = await request();
    expect(response.status).toBe(403);
    expect(documentPreview).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("returns a retryable error without disclosing storage credentials or object keys", async () => {
    vi.mocked(documentPreview).mockRejectedValue(new Error("private-bucket/documents/internal-key"));
    const response = await request();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("internal-key");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
