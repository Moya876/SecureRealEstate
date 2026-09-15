import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Actor } from "@/lib/policy";

const providers = vi.hoisted(() => ({ sendEmail: vi.fn(), signUpload: vi.fn(), finalizeUpload: vi.fn(), deleteStaging: vi.fn(), signDownload: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: providers.sendEmail }));
vi.mock("@/lib/storage", () => ({ signUpload: providers.signUpload, finalizeUpload: providers.finalizeUpload, deleteStaging: providers.deleteStaging, signDownload: providers.signDownload }));
const postgres = new PGlite();
const database = drizzle(postgres, { schema });
vi.mock("@/db", () => ({ getDb: () => database }));
import * as rental from "@/lib/rental";
import { getAuth } from "@/lib/auth";
import { safeReturnPath, propertyInput, uploadInput } from "@/lib/validation";

const landlord: Actor = { id: randomUUID(), email: "landlord@example.com", role: "member", emailVerified: true };
const other: Actor = { id: randomUUID(), email: "other@example.com", role: "member", emailVerified: true };
const tenant: Actor = { id: randomUUID(), email: "tenant@example.com", role: "member", emailVerified: true };
const admin: Actor = { id: randomUUID(), email: "reviewer@example.com", role: "admin", emailVerified: true };
const details = { legalName: "Test Tenant", phone: "8765550100", currentAddress: "A private home address", employmentStatus: "employed", employerName: "Sample Employer", employerEmail: "hr@example.com", previousLandlordName: "Previous Landlord", previousLandlordPhone: "8765550200" };
beforeAll(async () => { await migrate(database, { migrationsFolder: "./drizzle" }); });
beforeEach(async () => {
  await postgres.exec('TRUNCATE TABLE auth_user CASCADE');
  await postgres.exec('TRUNCATE TABLE auth_rate_limit, auth_verification');
  await database.insert(schema.user).values([landlord, other, tenant, admin].map((a) => ({ ...a, name: a.email.split("@")[0] })));
  vi.clearAllMocks(); providers.sendEmail.mockResolvedValue("test-message-id"); providers.signUpload.mockResolvedValue("https://storage.example.com/signed-put"); providers.finalizeUpload.mockResolvedValue(undefined); providers.deleteStaging.mockResolvedValue(undefined); providers.signDownload.mockResolvedValue("https://storage.example.com/signed-get");
});
afterAll(async () => { await postgres.close(); });
async function invitation() {
  const property = await rental.saveProperty(landlord, { name: "Garden Apartment", address: "14 Garden Avenue, Kingston 6", monthlyRent: 145000, unit: "Unit 4" });
  const invited = await rental.inviteTenant(landlord, { propertyId: property.id, tenantName: "Test Tenant", tenantEmail: tenant.email, monthlyRent: 140000, expiryDays: 7 });
  const token = providers.sendEmail.mock.calls[0][0].text.match(/\/invite\/([\w-]+)/)[1];
  return { property, id: invited.id, token };
}
async function submittedCase() {
  const created = await invitation(); await rental.acceptInvitation(tenant, created.token, true); await rental.saveSubmission(tenant, created.id, details);
  for (const kind of ["identity", "employment", "bank_statement"]) {
    const upload = await rental.beginUpload(tenant, created.id, { kind, filename: `${kind}.pdf`, mimeType: "application/pdf", size: 100 });
    await rental.completeUpload(tenant, upload.id);
  }
  await rental.submitForReview(tenant, created.id); return created;
}
describe("persistent rental workflow and privacy", () => {
  it("isolates properties and preserves request snapshots across property edits", async () => {
    const { property, id } = await invitation();
    await expect(rental.saveProperty(other, { ...property, name: "Hijacked" }, property.id)).rejects.toThrow();
    await expect(rental.inviteTenant(other, { propertyId: property.id, tenantName: "Test Tenant", tenantEmail: tenant.email, monthlyRent: 1, expiryDays: 7 })).rejects.toThrow();
    await rental.saveProperty(landlord, { ...property, name: "Renamed", monthlyRent: 200000 }, property.id);
    expect(await rental.listProperties(other)).toEqual([]);
    const row = await rental.getLandlordRequest(landlord, id); expect(row.propertyName).toBe("Garden Apartment"); expect(row.monthlyRent).toBe(140000);
    await expect(rental.getLandlordRequest(other, id)).rejects.toThrow();
    expect(row).not.toHaveProperty("tokenHash"); expect(row).not.toHaveProperty("tenantEmail");
  });
  it("accepts an invitation only for the verified recipient and consumes the token", async () => {
    const { id, token } = await invitation();
    const [stored] = await database.select().from(schema.requests).where(eq(schema.requests.id, id));
    expect(stored.tokenHash).toBe(rental.hashToken(token)); expect(stored.tokenHash).not.toBe(token);
    await expect(rental.acceptInvitation(other, token, true)).rejects.toThrow();
    await expect(rental.acceptInvitation({ ...tenant, emailVerified: false }, token, true)).rejects.toThrow();
    await expect(rental.acceptInvitation(tenant, token, false)).rejects.toThrow();
    await rental.acceptInvitation(tenant, token, true);
    await expect(rental.acceptInvitation(tenant, token, true)).rejects.toThrow();
    expect((await rental.tenantCase(tenant, id)).details.consentVersion).toBe("2026-09-v1");
  });
  it("rejects expired and cancelled invitations", async () => {
    const { id, token } = await invitation();
    await database.update(schema.requests).set({ expiresAt: new Date(0) }).where(eq(schema.requests.id, id));
    await expect(rental.acceptInvitation(tenant, token, true)).rejects.toThrow();
    await rental.closeRequest(landlord, id, "cancelled");
    await expect(rental.resendInvite(landlord, id)).rejects.toThrow();
  });
  it("retains a failed email request and allows retry without pretending it was sent", async () => {
    providers.sendEmail.mockRejectedValueOnce(new Error("provider unavailable"));
    const { id } = await invitation();
    expect((await rental.getLandlordRequest(landlord, id)).deliveryStatus).toBe("failed");
    expect((await rental.resendInvite(landlord, id)).emailSent).toBe(true);
    expect((await rental.getLandlordRequest(landlord, id)).deliveryStatus).toBe("sent");
  });
  it("requires saved details and all required documents before review", async () => {
    const { id, token } = await invitation(); await rental.acceptInvitation(tenant, token, true);
    await expect(rental.submitForReview(tenant, id)).rejects.toThrow();
    await rental.saveSubmission(tenant, id, details);
    await expect(rental.submitForReview(tenant, id)).rejects.toThrow("all three");
    await expect(rental.beginUpload(landlord, id, { kind: "identity", filename: "id.pdf", mimeType: "application/pdf", size: 100 })).rejects.toThrow();
  });
  it("runs submission, information request, resubmission, and final result without leaking private data", async () => {
    const { id } = await submittedCase();
    await expect(rental.saveSubmission(tenant, id, details)).rejects.toThrow();
    await expect(rental.adminCase(landlord, id)).rejects.toThrow();
    await expect(rental.adminCase({ ...landlord, role: "admin" }, id)).rejects.toThrow();
    const fullCase = await rental.adminCase(admin, id);
    expect(fullCase.details.employerEmail).toBe("hr@example.com"); expect(fullCase.files).toHaveLength(3);
    await expect(rental.documentDownload(landlord, fullCase.files[0].id)).rejects.toThrow();
    expect(await rental.documentDownload(admin, fullCase.files[0].id)).toContain("signed-get");
    await rental.publishReview(admin, id, { outcome: "needs_information", internalNotes: "Private notes not for landlord", tenantMessage: "Please check your employer contact." });
    expect((await rental.tenantCase(tenant, id)).tenantMessage).toContain("employer");
    await rental.submitForReview(tenant, id);
    await rental.publishReview(admin, id, { outcome: "meets_requirement", internalNotes: "Private financial data and references", tenantMessage: "" });
    const visible = await rental.getLandlordRequest(landlord, id);
    expect(visible.result).toBe("meets_requirement"); expect(visible.status).toBe("complete");
    expect(JSON.stringify(visible)).not.toMatch(/hr@example.com|Private financial|internalNotes|objectKey|employerEmail|bank_statement/);
    await expect(rental.publishReview(admin, id, { outcome: "does_not_meet", internalNotes: "Should not overwrite a final result" })).rejects.toThrow();
    await expect(rental.beginUpload(tenant, id, { kind: "identity", filename: "id.pdf", mimeType: "application/pdf", size: 100 })).rejects.toThrow();
  });
  it("blocks completion of an outstanding upload after withdrawal", async () => {
    const { id, token } = await invitation(); await rental.acceptInvitation(tenant, token, true);
    const file = await rental.beginUpload(tenant, id, { kind: "identity", filename: "id.pdf", mimeType: "application/pdf", size: 100 });
    await rental.closeRequest(tenant, id, "withdrawn"); await expect(rental.completeUpload(tenant, file.id)).rejects.toThrow();
    expect(providers.finalizeUpload).not.toHaveBeenCalled();
  });
  it("rejects invalid amounts, unsupported uploads and external redirects", () => {
    expect(propertyInput.safeParse({ name: "Property", address: "Kingston", monthlyRent: "NaN" }).success).toBe(false);
    expect(uploadInput.safeParse({ kind: "identity", filename: "malware.html", mimeType: "text/html", size: 10 }).success).toBe(false);
    expect(uploadInput.safeParse({ kind: "identity", filename: "id.pdf", mimeType: "application/pdf", size: 11000000 }).success).toBe(false);
    for (const path of ["//evil.test", "https://evil.test", "/dashboard\\evil", "/dashboardx"]) expect(safeReturnPath(path)).toBe("/dashboard");
    expect(safeReturnPath("/invite/abc")).toBe("/invite/abc");
  });
});
describe("Better Auth integration", () => {
  it("verifies email, hashes passwords, issues sessions, and refuses client-selected admin roles", async () => {
    const auth = getAuth();
    const post = (path: string, body: object) => auth.handler(new Request(`http://localhost:3000/api/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" }, body: JSON.stringify(body) }));
    const signup = await post("sign-up/email", { name: "New Member", email: "new@example.com", password: "test-password-only-1234", role: "admin", callbackURL: "/dashboard" });
    expect(signup.status).toBe(200);
    const [member] = await database.select().from(schema.user).where(eq(schema.user.email, "new@example.com"));
    expect(member.role).toBe("member"); expect(member.emailVerified).toBe(false);
    const [account] = await database.select().from(schema.account).where(eq(schema.account.userId, member.id));
    expect(account.password).not.toBe("test-password-only-1234"); expect(account.password?.length).toBeGreaterThan(50);
    expect((await post("sign-in/email", { email: member.email, password: "test-password-only-1234" })).status).toBe(403);
    const url = providers.sendEmail.mock.calls[0][0].text.match(/http[^\s]+/)[0];
    await auth.handler(new Request(url));
    const signedIn = await post("sign-in/email", { email: member.email, password: "test-password-only-1234" });
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const current = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(current?.user.email).toBe(member.email); expect(current?.user.role).toBe("member");
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
  });
});
