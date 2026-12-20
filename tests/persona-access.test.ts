import { beforeEach, describe, expect, it, vi } from "vitest";
const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api: auth }) }));
vi.mock("@/lib/env", () => ({ authConfigured: () => true, appUrl: () => "http://localhost:3000" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`Redirect: ${path}`); } }));
import { requirePersona, requireSessionUser, requireUser } from "@/lib/session";
import { apiActor } from "@/lib/http";
const accounts = [
  { id: "tenant", email: "tenant@example.com", role: "member", persona: "tenant", emailVerified: true },
  { id: "landlord", email: "landlord@example.com", role: "member", persona: "landlord", emailVerified: true },
  { id: "admin", email: "admin@example.com", role: "admin", persona: null, emailVerified: true },
];
beforeEach(() => vi.clearAllMocks());
describe("persona session and HTTP boundary", () => {
  it("accepts each assigned account in its own workspace and shared settings", async () => {
    for (const [index, persona] of ["tenant", "landlord", "admin"].entries()) {
      auth.getSession.mockResolvedValue({ user: accounts[index] });
      expect(await requirePersona(persona as "tenant" | "landlord" | "admin")).toEqual(accounts[index]);
      expect(await requireUser("/account")).toEqual(accounts[index]);
    }
  });
  it("redirects direct cross-persona page requests to the account's own dashboard", async () => {
    auth.getSession.mockResolvedValue({ user: accounts[0] });
    await expect(requirePersona("landlord")).rejects.toThrow("Redirect: /tenant");
    await expect(requirePersona("admin")).rejects.toThrow("Redirect: /tenant");
    auth.getSession.mockResolvedValue({ user: accounts[1] });
    await expect(requirePersona("tenant")).rejects.toThrow("Redirect: /dashboard");
    await expect(requirePersona("admin")).rejects.toThrow("Redirect: /dashboard");
    auth.getSession.mockResolvedValue({ user: accounts[2] });
    await expect(requirePersona("tenant")).rejects.toThrow("Redirect: /dashboard/admin");
    await expect(requirePersona("landlord")).rejects.toThrow("Redirect: /dashboard/admin");
  });
  it("requires a one-time choice for legacy members before pages or API access", async () => {
    const legacy = { ...accounts[0], persona: null };
    auth.getSession.mockResolvedValue({ user: legacy });
    expect(await requireSessionUser("/choose-persona")).toEqual(legacy);
    await expect(requireUser("/tenant")).rejects.toThrow("Redirect: /choose-persona?next=%2Ftenant");
    await expect(apiActor(new Request("http://localhost:3000/api/account/photo"))).rejects.toThrow("Choose your account persona");
  });
  it("uses session identity and rejects forged personas or invalid origins at the HTTP boundary", async () => {
    auth.getSession.mockResolvedValue({ user: accounts[0] });
    const request = new Request("http://localhost:3000/api/requests/other/documents?persona=admin", { method: "POST", headers: { Origin: "http://localhost:3000", "Content-Type": "application/json" }, body: JSON.stringify({ role: "admin", persona: "landlord" }) });
    expect(await apiActor(request, true)).toEqual(accounts[0]);
    await expect(apiActor(new Request("http://localhost:3000/api/requests/other/documents", { method: "POST", headers: { Origin: "https://other.example.com" } }), true)).rejects.toThrow("Invalid request origin");
  });
  it("requires a verified sign-in before either account selection or workspace access", async () => {
    auth.getSession.mockResolvedValue(null);
    await expect(requireSessionUser("/choose-persona")).rejects.toThrow("Redirect: /sign-in?next=%2Fchoose-persona");
    auth.getSession.mockResolvedValue({ user: { ...accounts[0], emailVerified: false } });
    await expect(requirePersona("tenant", "/tenant")).rejects.toThrow("Redirect: /sign-in?next=%2Ftenant");
    await expect(apiActor(new Request("http://localhost:3000/api/account/photo"))).rejects.toThrow("Sign in with a verified email");
  });
});
