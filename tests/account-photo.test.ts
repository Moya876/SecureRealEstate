import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccessError } from "@/lib/policy";

vi.mock("@/lib/http", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/http")>(), apiActor: vi.fn() }));
vi.mock("@/lib/profile", () => ({ accountPhoto: vi.fn() }));
import { apiActor } from "@/lib/http";
import { accountPhoto } from "@/lib/profile";
import { GET } from "@/app/api/account/photo/route";

const actor = { id: "owner", name: "Owner", email: "owner@example.test", emailVerified: true, role: "member", createdAt: new Date(), updatedAt: new Date() };
const request = () => GET(new Request("http://localhost:3000/api/account/photo?userId=another-account"));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(apiActor).mockResolvedValue(actor); });
describe("private account photo HTTP boundary", () => {
  it("uses the session owner rather than a requested account and serves a non-cacheable image", async () => {
    vi.mocked(accountPhoto).mockResolvedValue({ mimeType: "image/png", body: new Blob([new Uint8Array(100)]).stream() });
    const response = await request();
    expect(accountPhoto).toHaveBeenCalledExactlyOnceWith(actor);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect((await response.arrayBuffer()).byteLength).toBe(100);
  });
  it("rejects unauthenticated requests before reading storage", async () => {
    vi.mocked(apiActor).mockRejectedValue(new AccessError("Sign in first."));
    const response = await request();
    expect(response.status).toBe(403);
    expect(accountPhoto).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("returns a non-cacheable 404 when no photo exists", async () => {
    vi.mocked(accountPhoto).mockResolvedValue(null);
    const response = await request();
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("does not disclose private object keys on storage failure", async () => {
    vi.mocked(accountPhoto).mockRejectedValue(new Error("private-bucket/profiles/owner/internal-key"));
    const response = await request();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("internal-key");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
