import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Actor } from "@/lib/policy";

const providers = vi.hoisted(() => ({ sendEmail: vi.fn(), signUpload: vi.fn(), finalizeUpload: vi.fn(), deleteStaging: vi.fn(), readDocument: vi.fn(), signDownload: vi.fn(), writeProfilePhoto: vi.fn(), deleteProfilePhotoObject: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: providers.sendEmail }));
vi.mock("@/lib/storage", () => ({ signUpload: providers.signUpload, finalizeUpload: providers.finalizeUpload, deleteStaging: providers.deleteStaging, readDocument: providers.readDocument, signDownload: providers.signDownload, writeProfilePhoto: providers.writeProfilePhoto, deleteProfilePhotoObject: providers.deleteProfilePhotoObject }));
const postgres = new PGlite();
const database = drizzle(postgres, { schema });
vi.mock("@/db", () => ({ getDb: () => database }));
import * as rental from "@/lib/rental";
import * as profile from "@/lib/profile";
import * as notifications from "@/lib/notifications";
import { assignAccountPersona } from "@/lib/account-persona";
import { personaFor, dashboardFor, navigationFor } from "@/lib/personas";
import { getAuth } from "@/lib/auth";
import { maxProfilePhotoSize, safeReturnPath, propertyInput, uploadInput, submissionFormInput, submissionInput } from "@/lib/validation";

const landlord: Actor = { id: randomUUID(), email: "landlord@example.com", role: "member", persona: "landlord", emailVerified: true };
const other: Actor = { id: randomUUID(), email: "other@example.com", role: "member", persona: "tenant", emailVerified: true };
const tenant: Actor = { id: randomUUID(), email: "tenant@example.com", role: "member", persona: "tenant", emailVerified: true };
const admin: Actor = { id: randomUUID(), email: "reviewer@example.com", role: "admin", emailVerified: true };
const details = { legalName: "Test Tenant", phone: "8765550100", currentAddress: "A private home address", employmentStatus: "employed", employerName: "Sample Employer", employerEmail: "hr@example.com", previousLandlordName: "Previous Landlord", previousLandlordPhone: "8765550200" };
beforeAll(async () => { await migrate(database, { migrationsFolder: "./drizzle" }); });
beforeEach(async () => {
  await postgres.exec('TRUNCATE TABLE auth_user CASCADE');
  await postgres.exec('TRUNCATE TABLE auth_rate_limit, auth_verification');
  await database.insert(schema.user).values([landlord, other, tenant, admin].map((a) => ({ ...a, persona: a.persona as "tenant" | "landlord" | null | undefined, name: a.email.split("@")[0] })));
  vi.clearAllMocks(); providers.sendEmail.mockResolvedValue("test-message-id"); providers.signUpload.mockResolvedValue("https://storage.example.com/signed-put"); providers.finalizeUpload.mockResolvedValue(undefined); providers.deleteStaging.mockResolvedValue(undefined); providers.readDocument.mockImplementation(async () => new Blob([new Uint8Array(100)]).stream()); providers.signDownload.mockResolvedValue("https://storage.example.com/signed-get");
  providers.writeProfilePhoto.mockResolvedValue(undefined); providers.deleteProfilePhotoObject.mockResolvedValue(undefined);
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
  it("assigns legacy accounts once, retains their records and serializes competing choices", async () => {
    const legacy: Actor = { id: randomUUID(), email: "legacy@example.com", role: "member", persona: null, emailVerified: true };
    await database.insert(schema.user).values({ id: legacy.id, name: "Legacy account", email: legacy.email, emailVerified: true });
    await database.insert(schema.properties).values({ landlordId: legacy.id, name: "Existing property", address: "Existing rental address", monthlyRent: 100000 });
    await database.insert(schema.requests).values({ landlordId: landlord.id, tenantId: legacy.id, tenantName: "Legacy account", tenantEmail: legacy.email, propertyName: "Existing application", propertyAddress: "Existing address", monthlyRent: 100000, expiresAt: new Date(), status: "in_progress" });
    const choices = await Promise.allSettled([assignAccountPersona(legacy, "tenant"), assignAccountPersona(legacy, "landlord")]);
    expect(choices.filter((choice) => choice.status === "fulfilled")).toHaveLength(1);
    expect(choices.filter((choice) => choice.status === "rejected")).toHaveLength(1);
    const [account] = await database.select().from(schema.user).where(eq(schema.user.id, legacy.id));
    expect(["tenant", "landlord"]).toContain(account.persona);
    await expect(assignAccountPersona(legacy, "tenant")).rejects.toThrow();
    expect(await database.select().from(schema.properties).where(eq(schema.properties.landlordId, legacy.id))).toHaveLength(1);
    expect(await database.select().from(schema.requests).where(eq(schema.requests.tenantId, legacy.id))).toHaveLength(1);
    await expect(assignAccountPersona(admin, "tenant")).rejects.toThrow();
    await expect(assignAccountPersona({ ...legacy, emailVerified: false }, "tenant")).rejects.toThrow();
    await expect(assignAccountPersona(legacy, "admin")).rejects.toThrow();
  });
  it("blocks cross-persona services even when the account owns legacy records", async () => {
    const { id } = await submittedCase();
    const tenantAsLandlord = { ...tenant, persona: "landlord" };
    const landlordAsTenant = { ...landlord, persona: "tenant" };
    for (const actor of [landlord, admin, { ...tenant, persona: null }]) {
      await expect(rental.listTenantRequests(actor)).rejects.toThrow();
      await expect(rental.startTenantVerification(actor, {})).rejects.toThrow();
      await expect(rental.beginUpload(actor, id, { kind: "identity", filename: "test.pdf", mimeType: "application/pdf", size: 100 })).rejects.toThrow();
    }
    await expect(rental.tenantCase(tenantAsLandlord, id)).rejects.toThrow();
    await expect(rental.saveSubmission(tenantAsLandlord, id, details)).rejects.toThrow();
    await expect(rental.closeRequest(tenantAsLandlord, id, "withdrawn")).rejects.toThrow();
    await expect(rental.getLandlordRequest(landlordAsTenant, id)).rejects.toThrow();
    await expect(rental.closeRequest(landlordAsTenant, id, "cancelled")).rejects.toThrow();
    for (const actor of [tenant, admin, { ...landlord, persona: null }]) {
      await expect(rental.listProperties(actor)).rejects.toThrow();
      await expect(rental.listLandlordRequests(actor)).rejects.toThrow();
      await expect(rental.saveProperty(actor, { name: "Wrong workspace", address: "Kingston address", monthlyRent: 100000 })).rejects.toThrow();
    }
    await expect(rental.reviewQueue(tenant)).rejects.toThrow();
    await expect(rental.reviewQueue(landlord)).rejects.toThrow();
    expect((await notifications.listNotifications(tenantAsLandlord)).items).toEqual([]);
    expect((await notifications.listNotifications(landlordAsTenant)).items).toEqual([]);
    await expect(notifications.listNotifications({ ...tenant, persona: null })).rejects.toThrow();
  });
  it("rejects invitations to an existing landlord or admin account", async () => {
    const property = await rental.saveProperty(landlord, { name: "Garden apartment", address: "Kingston address", monthlyRent: 100000 });
    await expect(rental.inviteTenant(landlord, { propertyId: property.id, tenantName: "Admin", tenantEmail: admin.email, monthlyRent: 100000, expiryDays: 7 })).rejects.toThrow();
    await database.update(schema.user).set({ persona: "landlord" }).where(eq(schema.user.id, other.id));
    await expect(rental.inviteTenant(landlord, { propertyId: property.id, tenantName: "Other", tenantEmail: other.email, monthlyRent: 100000, expiryDays: 7 })).rejects.toThrow();
    expect(await database.select().from(schema.requests)).toHaveLength(0);
  });
  it("gives each persona a distinct menu and dashboard destination", () => {
    expect(personaFor(admin)).toBe("admin");
    expect(personaFor({ ...tenant, role: "admin" })).toBe("admin");
    expect(personaFor({ role: "member", persona: "admin" })).toBeNull();
    expect(dashboardFor(tenant)).toBe("/tenant");
    expect(dashboardFor(landlord)).toBe("/dashboard");
    expect(dashboardFor(admin)).toBe("/dashboard/admin");
    expect(dashboardFor({ ...tenant, persona: null })).toBe("/choose-persona");
    const shared = ["/notifications", "/account", "/help"];
    expect(navigationFor("tenant").map(([, href]) => href)).toEqual(["/tenant", "/tenant/new", "/tenant/shared", ...shared]);
    expect(navigationFor("landlord").map(([, href]) => href)).toEqual(["/dashboard", "/dashboard/properties", "/dashboard/requests", "/dashboard/requests/new", ...shared]);
    expect(navigationFor("admin").map(([, href]) => href)).toEqual(["/dashboard/admin", ...shared]);
  });
  it("migrates existing reference contacts without losing or inventing details", async () => {
    await postgres.exec(`CREATE SCHEMA reference_migration_check;
      SET search_path TO reference_migration_check;
      CREATE TABLE tenant_submissions (request_id text, previous_landlord_name text NOT NULL, previous_landlord_phone text NOT NULL);
      INSERT INTO tenant_submissions VALUES ('existing', 'Original Landlord', '8765550200'), ('blank', '', ''), ('partial', 'Name only', '');`);
    try {
      await postgres.exec(readFileSync("./drizzle/0004_landlord_references.sql", "utf8"));
      const result = await postgres.query<{ request_id: string; landlord_references: unknown; previous_landlord_name: string }>("SELECT * FROM tenant_submissions ORDER BY request_id");
      expect(result.rows[0].landlord_references).toEqual([]);
      expect(result.rows[1]).toMatchObject({ previous_landlord_name: "Original Landlord", landlord_references: [{ name: "Original Landlord", phone: "8765550200", email: "", rentalAddress: "", startDate: "", endDate: "" }] });
      expect(result.rows[2].landlord_references).toEqual([{ name: "Name only", phone: "", email: "", rentalAddress: "", startDate: "", endDate: "" }]);
    } finally {
      await postgres.exec("SET search_path TO public; DROP SCHEMA reference_migration_check CASCADE;");
    }
  });
  it("saves, replaces and removes optional references without changing other tenants' applications", async () => {
    const { id, token } = await invitation();
    await rental.acceptInvitation(tenant, token, true);
    const references = [
      { name: "First Landlord", phone: "8765550300", email: "first@example.com", rentalAddress: "9 First Avenue", startDate: "2022-01-01", endDate: "2023-06-30" },
      { name: "Second Landlord", email: " SECOND@example.com ", rentalAddress: "10 Second Avenue" },
      { name: "Third Landlord", phone: "8765550302" },
    ];
    await rental.saveSubmission(tenant, id, { ...details, landlordReferences: references });
    const saved = (await rental.tenantCase(tenant, id)).details;
    expect(saved.landlordReferences).toHaveLength(3);
    expect(saved.landlordReferences[1]).toMatchObject({ email: "second@example.com", phone: "", startDate: "", endDate: "" });
    expect(saved.previousLandlordName).toBe("First Landlord");
    await expect(rental.saveSubmission(other, id, { ...details, landlordReferences: [] })).rejects.toThrow();
    await expect(rental.saveSubmission({ ...tenant, emailVerified: false }, id, { ...details, landlordReferences: [] })).rejects.toThrow();
    await rental.saveSubmission(tenant, id, { ...details, landlordReferences: [references[1]] });
    expect((await rental.tenantCase(tenant, id)).details.landlordReferences).toHaveLength(1);
    await rental.saveSubmission(tenant, id, { ...details, landlordReferences: [] });
    expect((await rental.tenantCase(tenant, id)).details).toMatchObject({ landlordReferences: [], previousLandlordName: "", previousLandlordPhone: "" });
    for (const kind of ["identity", "employment", "bank_statement"]) {
      const upload = await rental.beginUpload(tenant, id, { kind, filename: `${kind}.pdf`, mimeType: "application/pdf", size: 100 });
      await rental.completeUpload(tenant, upload.id);
    }
    await rental.submitForReview(tenant, id);
    expect((await rental.adminCase(admin, id)).details.landlordReferences).toEqual([]);
  });
  it("keeps reference contacts private through review, notifications and result sharing", async () => {
    const { id } = await submittedCase();
    await rental.publishReview(admin, id, { outcome: "needs_information", internalNotes: "Please check reference", tenantMessage: "Please update references" });
    const reference = { name: "Private Reference", email: "private-reference@example.com", rentalAddress: "99 Private Reference Road", startDate: "2020-02-29", endDate: "2024-01-01" };
    await rental.saveSubmission(tenant, id, { ...details, landlordReferences: [reference] });
    await rental.submitForReview(tenant, id);
    expect((await rental.adminCase(admin, id)).details.landlordReferences[0]).toMatchObject(reference);
    await expect(rental.adminCase({ ...landlord, role: "admin" }, id)).rejects.toThrow();
    await expect(rental.tenantCase(other, id)).rejects.toThrow();
    await expect(rental.saveSubmission(tenant, id, { ...details, landlordReferences: [] })).rejects.toThrow();
    await rental.publishReview(admin, id, { outcome: "meets_requirement", internalNotes: "Reference reviewed" });
    const link = await rental.shareTenantResult(tenant, id, true);
    const publicData = [await rental.getLandlordRequest(landlord, id), await rental.listLandlordRequests(landlord), await rental.sharedTenantResult(link.split("/").pop()!), await notifications.listNotifications(landlord), await notifications.listNotifications(tenant)];
    expect(JSON.stringify(publicData)).not.toMatch(/Private Reference|private-reference@example.com|99 Private Reference Road|landlordReferences/);
    expect((await rental.tenantCase(tenant, id)).details.landlordReferences[0]).toMatchObject(reference);
  });
  it("validates reference count, contact methods and real tenancy dates", () => {
    const valid = { name: "Previous Landlord", email: "reference@example.com" };
    expect(submissionInput.parse({ ...details, landlordReferences: [] }).landlordReferences).toEqual([]);
    expect(submissionInput.parse(details).landlordReferences[0]).toMatchObject({ name: details.previousLandlordName, phone: details.previousLandlordPhone });
    for (const references of [Array(4).fill(valid), [{ name: "No Contact" }], [{ ...valid, phone: "invalid" }], [{ ...valid, email: "invalid" }], [{ ...valid, startDate: "2023-02-29" }], [{ ...valid, startDate: "2024-03-01", endDate: "2024-02-29" }], [{ ...valid, rentalAddress: "a".repeat(301) }]]) {
      expect(submissionInput.safeParse({ ...details, landlordReferences: references }).success).toBe(false);
    }
    expect(submissionInput.parse({ ...details, landlordReferences: [{ ...valid, startDate: "2024-02-29" }] }).landlordReferences[0].startDate).toBe("2024-02-29");
  });
  it("parses reference form rows and rejects partially completed entries", () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(details)) form.set(key, value);
    form.set("reference.0.name", " First Landlord ");
    form.set("reference.0.email", "first@example.com");
    form.set("reference.2.name", "Last Landlord");
    form.set("reference.2.phone", "8765550400");
    expect(submissionInput.parse(submissionFormInput(form)).landlordReferences.map((reference) => reference.name)).toEqual(["First Landlord", "Last Landlord"]);
    form.set("reference.1.rentalAddress", "Incomplete reference");
    expect(submissionInput.safeParse(submissionFormInput(form)).success).toBe(false);
    for (const [key] of [...form]) if (key.startsWith("reference.")) form.delete(key);
    expect(submissionInput.parse(submissionFormInput(form)).landlordReferences).toEqual([]);
  });
  it("shows invitation notices only to the verified recipient while the invitation is active", async () => {
    const { id, token } = await invitation();
    const result = await notifications.listNotifications(tenant);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].href).toBeNull();
    expect(JSON.stringify(result)).not.toContain(token);
    expect((await notifications.listNotifications(other)).items).toEqual([]);
    await expect(notifications.listNotifications({ ...tenant, emailVerified: false })).rejects.toThrow();
    await database.update(schema.requests).set({ expiresAt: new Date(0) }).where(eq(schema.requests.id, id));
    expect((await notifications.listNotifications(tenant)).items).toEqual([]);
  });
  it("projects role-specific updates without private review or document information", async () => {
    const { id } = await submittedCase();
    expect((await notifications.listNotifications(tenant)).total).toBe(1);
    expect((await notifications.listNotifications(landlord)).total).toBe(2);
    expect((await notifications.listNotifications(admin)).items[0].href).toBe(`/dashboard/admin/${id}`);
    expect((await notifications.listNotifications(other)).total).toBe(0);
    await rental.publishReview(admin, id, { outcome: "needs_information", internalNotes: "Private reviewer assessment", tenantMessage: "Confidential reference correction" });
    const tenantItems = (await notifications.listNotifications(tenant)).items;
    expect(tenantItems.some((item) => item.title === "More information needed")).toBe(true);
    const landlordItems = (await notifications.listNotifications(landlord)).items;
    expect(landlordItems.some((item) => item.title === "Review awaiting information")).toBe(true);
    expect(JSON.stringify([...tenantItems, ...landlordItems])).not.toMatch(/Private reviewer|Confidential reference|hr@example.com|objectKey|metadata/);
    expect(Object.keys(tenantItems[0]).sort()).toEqual(["id", "title", "description", "href", "createdAt", "readAt"].sort());
    await rental.submitForReview(tenant, id);
    await rental.publishReview(admin, id, { outcome: "meets_requirement", internalNotes: "Private final assessment" });
    expect((await notifications.listNotifications(tenant)).items.some((item) => item.title === "Verification complete")).toBe(true);
    expect((await notifications.listNotifications({ ...tenant, role: "admin" })).items).toEqual([]);
  });
  it("persists read state per user and rejects inaccessible or private audit events", async () => {
    const { id } = await submittedCase();
    const [item] = (await notifications.listNotifications(tenant)).items;
    await notifications.setNotificationRead(tenant, item.id, true);
    await notifications.setNotificationRead(tenant, item.id, true);
    expect(await notifications.getNotificationCounts(tenant)).toEqual({ total: 1, unread: 0 });
    expect((await notifications.getNotificationCounts(admin)).unread).toBe(1);
    await expect(notifications.setNotificationRead(other, item.id, true)).rejects.toThrow();
    await notifications.setNotificationRead(tenant, item.id, false);
    expect((await notifications.getNotificationCounts(tenant)).unread).toBe(1);
    await notifications.markAllNotificationsRead(landlord);
    await notifications.markAllNotificationsRead(landlord);
    expect(await notifications.getNotificationCounts(landlord)).toEqual({ total: 2, unread: 0 });
    const [privateEvent] = await database.insert(schema.auditEvents).values({ requestId: id, action: "document.viewed", actorId: admin.id }).returning();
    await expect(notifications.setNotificationRead(tenant, privateEvent.id, true)).rejects.toThrow();
    await expect(notifications.markAllNotificationsRead({ ...tenant, emailVerified: false })).rejects.toThrow();
    await expect(notifications.setNotificationRead(tenant, "invalid", true)).rejects.toThrow();
    await rental.publishReview(admin, id, { outcome: "needs_information", internalNotes: "Private", tenantMessage: "Please update details" });
    expect((await notifications.getNotificationCounts(landlord)).unread).toBe(1);
  });
  it("removes reviewer access when an application is withdrawn", async () => {
    const { id } = await submittedCase();
    const [item] = (await notifications.listNotifications(admin)).items;
    await rental.closeRequest(tenant, id, "withdrawn");
    expect((await notifications.listNotifications(admin)).total).toBe(0);
    await expect(notifications.setNotificationRead(admin, item.id, true)).rejects.toThrow();
    expect((await notifications.listNotifications(landlord)).items.some((item) => item.title === "Application withdrawn")).toBe(true);
  });
  it("paginates notifications and marks all pages read without changing other users", async () => {
    const id = await rental.startTenantVerification(tenant, { tenantName: "Test Tenant", propertyName: "Target apartment", propertyAddress: "Kingston, Jamaica", monthlyRent: 120000, consent: true });
    await database.insert(schema.auditEvents).values(Array.from({ length: 30 }, (_, index) => ({ requestId: id, actorId: tenant.id, action: "submission.received", createdAt: new Date(Date.now() + index * 1000) })));
    const first = await notifications.listNotifications(tenant);
    const second = await notifications.listNotifications(tenant, { page: 2 });
    expect(first.items).toHaveLength(25);
    expect(second.items).toHaveLength(5);
    expect(new Set([...first.items, ...second.items].map((item) => item.id)).size).toBe(30);
    expect((await notifications.listNotifications(tenant, { page: 999 })).page).toBe(2);
    expect((await notifications.listNotifications(tenant, { page: NaN })).page).toBe(1);
    await notifications.markAllNotificationsRead(tenant);
    expect(await notifications.getNotificationCounts(tenant)).toEqual({ total: 30, unread: 0 });
    expect((await notifications.listNotifications(tenant, { unreadOnly: true })).items).toEqual([]);
    await notifications.setNotificationRead(tenant, first.items[0].id, false);
    expect((await notifications.listNotifications(tenant, { unreadOnly: true })).items).toHaveLength(1);
    expect(await notifications.getNotificationCounts(other)).toEqual({ total: 0, unread: 0 });
    expect(safeReturnPath("/notifications?view=unread")).toBe("/notifications?view=unread");
    expect(safeReturnPath("/notifications-evil")).not.toBe("/notifications-evil");
  });
  it("lists only the tenant's shared final results without exposing tokens or private records", async () => {
    const { id } = await submittedCase();
    await rental.publishReview(admin, id, { outcome: "meets_requirement", internalNotes: "Private affordability notes" });
    expect(await rental.listTenantSharedResults(tenant)).toEqual([]);
    const link = await rental.shareTenantResult(tenant, id, true);
    const [stored] = await database.select().from(schema.requests).where(eq(schema.requests.id, id));
    await database.insert(schema.requests).values({ ...stored, id: randomUUID(), tenantId: other.id, tenantEmail: other.email, resultShareTokenHash: rental.hashToken("another-tenants-token") });
    const rows = await rental.listTenantSharedResults(tenant);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id, propertyName: "Garden Apartment", result: "meets_requirement" });
    expect(Object.keys(rows[0]).sort()).toEqual(["id", "propertyName", "propertyAddress", "monthlyRent", "result", "resultPublishedAt", "expiresAt"].sort());
    expect(JSON.stringify(rows)).not.toContain(link.split("/").pop()!);
    expect(JSON.stringify(rows)).not.toContain(stored.resultShareTokenHash);
    await expect(rental.listTenantSharedResults(landlord)).rejects.toThrow();
    await expect(rental.listTenantSharedResults({ ...tenant, emailVerified: false })).rejects.toThrow();
    await database.update(schema.requests).set({ resultShareExpiresAt: new Date(0) }).where(eq(schema.requests.id, id));
    expect((await rental.listTenantSharedResults(tenant))[0].expiresAt).toEqual(new Date(0));
    await rental.revokeTenantResult(tenant, id);
    expect(await rental.listTenantSharedResults(tenant)).toEqual([]);
    expect(await rental.listTenantSharedResults(other)).toHaveLength(1);
  });
  it("starts an independent application only after verification and consent, without creating landlord property records", async () => {
    const input = { tenantName: "Test Tenant", propertyName: "Target apartment", propertyAddress: "Kingston, Jamaica", monthlyRent: 120000, consent: true, landlordId: landlord.id, tenantId: other.id };
    await expect(rental.startTenantVerification({ ...tenant, emailVerified: false }, input)).rejects.toThrow();
    await expect(rental.startTenantVerification(tenant, { ...input, consent: false })).rejects.toThrow();
    await expect(rental.startTenantVerification(tenant, { ...input, monthlyRent: 0 })).rejects.toThrow();
    expect(await database.select().from(schema.requests)).toHaveLength(0);
    const id = await rental.startTenantVerification(tenant, input);
    const [stored] = await database.select().from(schema.requests).where(eq(schema.requests.id, id));
    expect(stored).toMatchObject({ landlordId: null, propertyId: null, tenantId: tenant.id, status: "in_progress", tokenHash: null, monthlyRent: 120000 });
    expect(await database.select().from(schema.properties)).toHaveLength(0);
    expect((await rental.tenantCase(tenant, id)).details.consentVersion).toBe("2026-11-independent-v1");
    await expect(rental.tenantCase(other, id)).rejects.toThrow();
    await expect(rental.getLandlordRequest(landlord, id)).rejects.toThrow();
    await expect(rental.listLandlordRequests(tenant)).rejects.toThrow();
    await expect(rental.shareTenantResult(tenant, id, true)).rejects.toThrow();
    await expect(rental.submitForReview(tenant, id)).rejects.toThrow();
  });
  it("reviews independent submissions and shares only an explicitly authorized, expiring result", async () => {
    const id = await rental.startTenantVerification(tenant, { tenantName: "Test Tenant", propertyName: "Target apartment", propertyAddress: "Kingston, Jamaica", monthlyRent: 120000, consent: true });
    await rental.saveSubmission(tenant, id, details);
    for (const kind of ["identity", "employment", "bank_statement"]) {
      const upload = await rental.beginUpload(tenant, id, { kind, filename: `${kind}.pdf`, mimeType: "application/pdf", size: 100 });
      await rental.completeUpload(tenant, upload.id);
    }
    await rental.submitForReview(tenant, id);
    expect((await rental.reviewQueue(admin)).map((r) => r.id)).toContain(id);
    expect(await rental.reviewQueue({ ...tenant, role: "admin" })).toEqual([]);
    await expect(rental.adminCase({ ...tenant, role: "admin" }, id)).rejects.toThrow();
    await rental.publishReview(admin, id, { outcome: "needs_information", internalNotes: "Private reference information", tenantMessage: "Please check your reference." });
    expect(providers.sendEmail.mock.lastCall?.[0]).toMatchObject({ to: tenant.email });
    await rental.submitForReview(tenant, id);
    await rental.publishReview(admin, id, { outcome: "meets_requirement", internalNotes: "Private bank and income assessment" });
    expect(providers.sendEmail.mock.lastCall?.[0]).toMatchObject({ to: tenant.email });
    expect(providers.sendEmail.mock.lastCall?.[0].text).toContain(`/tenant/${id}`);
    await expect(rental.shareTenantResult(other, id, true)).rejects.toThrow();
    await expect(rental.shareTenantResult(tenant, id, false)).rejects.toThrow();
    const token = (await rental.shareTenantResult(tenant, id, true)).split("/").pop()!;
    const shared = await rental.sharedTenantResult(token);
    expect(shared).toMatchObject({ tenantName: "Test Tenant", monthlyRent: 120000, result: "meets_requirement", tenantInitiated: true });
    expect(Object.keys(shared).sort()).toEqual(["tenantName", "propertyName", "propertyAddress", "monthlyRent", "result", "resultPublishedAt", "expiresAt", "tenantInitiated"].sort());
    expect(JSON.stringify(shared)).not.toMatch(/hr@example.com|Private bank|internalNotes|objectKey|employerEmail/);
    await expect(rental.revokeTenantResult(other, id)).rejects.toThrow();
    const replacement = (await rental.shareTenantResult(tenant, id, true)).split("/").pop()!;
    await expect(rental.sharedTenantResult(token)).rejects.toThrow();
    await database.update(schema.requests).set({ resultShareExpiresAt: new Date(0) }).where(eq(schema.requests.id, id));
    await expect(rental.sharedTenantResult(replacement)).rejects.toThrow();
    const current = (await rental.shareTenantResult(tenant, id, true)).split("/").pop()!;
    await rental.revokeTenantResult(tenant, id);
    await expect(rental.sharedTenantResult(current)).rejects.toThrow();
    await expect(rental.sharedTenantResult("invalid")).rejects.toThrow();
  });
  it("isolates properties and preserves request snapshots across property edits", async () => {
    const { property, id } = await invitation();
    await expect(rental.saveProperty(other, { ...property, name: "Hijacked" }, property.id)).rejects.toThrow();
    await expect(rental.inviteTenant(other, { propertyId: property.id, tenantName: "Test Tenant", tenantEmail: tenant.email, monthlyRent: 1, expiryDays: 7 })).rejects.toThrow();
    await rental.saveProperty(landlord, { ...property, name: "Renamed", monthlyRent: 200000 }, property.id);
    expect(await rental.listProperties({ ...other, persona: "landlord" })).toEqual([]);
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
  it("previews submitted documents only for independent verified reviewers and logs access", async () => {
    const { id } = await submittedCase();
    const { files } = await rental.adminCase(admin, id);
    for (const actor of [landlord, tenant, other, { ...admin, emailVerified: false }, { ...landlord, role: "admin" }, { ...tenant, role: "admin" }]) {
      await expect(rental.documentPreview(actor, files[0].id)).rejects.toThrow();
    }
    expect(providers.readDocument).not.toHaveBeenCalled();
    const preview = await rental.documentPreview(admin, files[0].id);
    expect(preview.mimeType).toBe("application/pdf");
    expect((await new Response(preview.body).arrayBuffer()).byteLength).toBe(100);
    expect(providers.readDocument).toHaveBeenCalledWith(expect.stringMatching(/^documents\//), 100);
    expect((await rental.adminCase(admin, id)).audit.some((event) => event.action === "document.preview_authorized")).toBe(true);
    await rental.closeRequest(tenant, id, "withdrawn");
    await expect(rental.documentPreview(admin, files[0].id)).rejects.toThrow();
    await expect(rental.documentDownload(admin, files[0].id)).rejects.toThrow();
  });
  it("rejects pending and superseded evidence and exposes the replacement after resubmission", async () => {
    const { id } = await submittedCase();
    const original = (await rental.adminCase(admin, id)).files.find((file) => file.kind === "identity")!;
    await rental.publishReview(admin, id, { outcome: "needs_information", internalNotes: "Identity image unclear", tenantMessage: "Please upload a clearer ID." });
    const replacement = await rental.beginUpload(tenant, id, { kind: "identity", filename: "clear-id.png", mimeType: "image/png", size: 100 });
    await expect(rental.documentPreview(admin, replacement.id)).rejects.toThrow();
    await rental.completeUpload(tenant, replacement.id);
    await expect(rental.documentPreview(admin, original.id)).rejects.toThrow();
    await expect(rental.documentDownload(admin, original.id)).rejects.toThrow();
    await rental.submitForReview(tenant, id);
    expect((await rental.adminCase(admin, id)).files).toHaveLength(3);
    expect((await rental.documentPreview(admin, replacement.id)).mimeType).toBe("image/png");
    await rental.publishReview(admin, id, { outcome: "meets_requirement", internalNotes: "Evidence now complete" });
    expect((await rental.documentPreview(admin, replacement.id)).mimeType).toBe("image/png");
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
const photoFile = () => new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/H0AAAAASUVORK5CYII=", "base64")], "photo.png", { type: "image/png" });
describe("private account profiles", () => {
  it("saves only the current account's contact fields without changing application snapshots or identity", async () => {
    const { id } = await submittedCase();
    expect(await profile.getAccountProfile(tenant)).toMatchObject({ phone: "", additionalPhone: "", address: "", photoVersion: null });
    await profile.saveAccountProfile(tenant, { phone: "+1 (876) 555-0123", additionalPhone: "8765550456", address: "  A new private address  ", userId: other.id, role: "admin", name: "Changed name", email: "attacker@example.com", photoKey: "another/photo" });
    expect(await profile.getAccountProfile(tenant)).toMatchObject({ email: tenant.email, phone: "+1 (876) 555-0123", additionalPhone: "8765550456", address: "A new private address", photoVersion: null });
    expect(await profile.getAccountProfile(other)).toMatchObject({ phone: "", address: "" });
    expect((await rental.tenantCase(tenant, id)).details.currentAddress).toBe(details.currentAddress);
    const [owner] = await database.select().from(schema.user).where(eq(schema.user.id, tenant.id));
    expect(owner).toMatchObject({ name: "tenant", email: tenant.email, role: "member", image: null });
    await profile.saveAccountProfile(tenant, { phone: "", additionalPhone: "", address: "" });
    expect(await profile.getAccountProfile(tenant)).toMatchObject({ phone: "", additionalPhone: "", address: "" });
  });
  it("supports each verified user role and rejects invalid or unverified profile changes", async () => {
    const unverified = { ...tenant, emailVerified: false };
    await expect(profile.getAccountProfile(unverified)).rejects.toThrow();
    await expect(profile.saveAccountProfile(unverified, {})).rejects.toThrow();
    await expect(profile.saveAccountPhoto(unverified, photoFile())).rejects.toThrow();
    await expect(profile.removeAccountPhoto(unverified)).rejects.toThrow();
    await expect(profile.accountPhoto(unverified)).rejects.toThrow();
    for (const input of [{ phone: "abc" }, { additionalPhone: "123" }, { address: "abc" }, { address: "x".repeat(301) }]) await expect(profile.saveAccountProfile(tenant, input)).rejects.toThrow();
    expect(await database.select().from(schema.userProfiles)).toHaveLength(0);
    for (const actor of [tenant, landlord, admin]) {
      await profile.saveAccountProfile(actor, { phone: "8765550123", address: `${actor.role} account address` });
      expect((await profile.getAccountProfile(actor)).phone).toBe("8765550123");
    }
    await expect(profile.getAccountProfile({ ...tenant, id: randomUUID() })).rejects.toThrow();
    expect(safeReturnPath("/account")).toBe("/account");
    expect(safeReturnPath("/account/payments")).toBe("/account/payments");
    expect(safeReturnPath("/account-other")).toBe("/dashboard");
    expect(safeReturnPath("//evil.test/account")).toBe("/dashboard");
  });
  it("keeps photos private through contact edits, replacement, and removal", async () => {
    const file = photoFile();
    await profile.saveAccountPhoto(tenant, file);
    const firstKey = providers.writeProfilePhoto.mock.calls[0][0];
    expect(firstKey).toMatch(new RegExp(`^profiles/${tenant.id}/`));
    const visible = await profile.getAccountProfile(tenant);
    expect(visible.photoVersion).not.toBeNull();
    expect(visible).not.toHaveProperty("photoKey");
    expect(await profile.accountPhoto(other)).toBeNull();
    await profile.accountPhoto(tenant);
    expect(providers.readDocument).toHaveBeenCalledWith(firstKey, file.size);
    await profile.saveAccountProfile(tenant, { address: "Saved contact address" });
    expect((await profile.getAccountProfile(tenant)).photoVersion).not.toBeNull();
    await profile.saveAccountPhoto(tenant, file);
    const nextKey = providers.writeProfilePhoto.mock.calls[1][0];
    expect(nextKey).not.toBe(firstKey);
    expect(providers.deleteProfilePhotoObject).toHaveBeenCalledWith(firstKey);
    providers.deleteProfilePhotoObject.mockRejectedValueOnce(new Error("cleanup unavailable"));
    await profile.removeAccountPhoto(tenant);
    expect(providers.deleteProfilePhotoObject).toHaveBeenCalledWith(nextKey);
    expect(await profile.accountPhoto(tenant)).toBeNull();
    expect(await profile.getAccountProfile(tenant)).toMatchObject({ address: "Saved contact address", photoVersion: null });
  });
  it("refuses unsupported, oversized and disguised files before writing storage", async () => {
    for (const file of [new File(["<svg/>"] , "photo.svg", { type: "image/svg+xml" }), new File(["<html>"], "photo.png", { type: "image/png" }), new File([], "empty.png", { type: "image/png" }), new File([new Uint8Array(maxProfilePhotoSize + 1)], "large.png", { type: "image/png" })]) await expect(profile.saveAccountPhoto(tenant, file)).rejects.toThrow();
    expect(providers.writeProfilePhoto).not.toHaveBeenCalled();
    expect(await database.select().from(schema.userProfiles)).toHaveLength(0);
  });
  it("preserves the current photo on storage or database failure and cleans up an uncommitted upload", async () => {
    await profile.saveAccountPhoto(tenant, photoFile());
    const firstKey = providers.writeProfilePhoto.mock.calls[0][0];
    providers.writeProfilePhoto.mockRejectedValueOnce(new Error("storage unavailable"));
    await expect(profile.saveAccountPhoto(tenant, photoFile())).rejects.toThrow("storage unavailable");
    const transaction = vi.spyOn(database, "transaction").mockRejectedValueOnce(new Error("database unavailable"));
    try { await expect(profile.saveAccountPhoto(tenant, photoFile())).rejects.toThrow("database unavailable"); } finally { transaction.mockRestore(); }
    const uncommittedKey = providers.writeProfilePhoto.mock.calls[2][0];
    expect(providers.deleteProfilePhotoObject).toHaveBeenCalledWith(uncommittedKey);
    await profile.accountPhoto(tenant);
    expect(providers.readDocument).toHaveBeenLastCalledWith(firstKey, photoFile().size);
  });
});

describe("Better Auth integration", () => {
  it("requires a valid signup persona and prevents duplicate-email persona changes", async () => {
    const auth = getAuth();
    const signup = (body: object) => auth.handler(new Request("http://localhost:3000/api/auth/sign-up/email", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" }, body: JSON.stringify(body) }));
    const input = { name: "Persona signup", email: "persona-signup@example.com", password: "test-password-only-1234" };
    for (const persona of [undefined, "admin", "both"]) {
      const response = await signup({ ...input, persona });
      expect(response.ok).toBe(false);
      expect(await database.select().from(schema.user).where(eq(schema.user.email, input.email))).toHaveLength(0);
    }
    await postgres.exec('TRUNCATE TABLE auth_rate_limit');
    const validSignup = await signup({ ...input, persona: "landlord" });
    expect(validSignup.status, await validSignup.text()).toBe(200);
    await database.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.email, input.email));
    await signup({ ...input, persona: "tenant" });
    const accounts = await database.select().from(schema.user).where(eq(schema.user.email, input.email));
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ role: "member", persona: "landlord" });
  });
  it("verifies email, hashes passwords, issues sessions, and refuses client-selected admin roles", async () => {
    const auth = getAuth();
    const post = (path: string, body: object) => auth.handler(new Request(`http://localhost:3000/api/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" }, body: JSON.stringify(body) }));
    const signup = await post("sign-up/email", { name: "New Member", email: "new@example.com", password: "test-password-only-1234", persona: "tenant", role: "admin", callbackURL: "/dashboard" });
    expect(signup.status).toBe(200);
    const [member] = await database.select().from(schema.user).where(eq(schema.user.email, "new@example.com"));
    expect(member.persona).toBe("tenant"); expect(member.role).toBe("member"); expect(member.emailVerified).toBe(false);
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
    expect(current?.user.persona).toBe("tenant");
    for (const persona of ["landlord", "admin", null]) {
      const response = await auth.handler(new Request("http://localhost:3000/api/auth/update-user", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie }, body: JSON.stringify({ persona }) }));
      expect(response.ok).toBe(false);
    }
    await auth.handler(new Request("http://localhost:3000/api/auth/update-user", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie }, body: JSON.stringify({ role: "admin" }) }));
    const rename = await auth.handler(new Request("http://localhost:3000/api/auth/update-user", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie }, body: JSON.stringify({ name: "Updated Member" }) }));
    expect(rename.status, await rename.text()).toBe(200);
    const [unchanged] = await database.select().from(schema.user).where(eq(schema.user.id, member.id));
    expect(unchanged).toMatchObject({ persona: "tenant", role: "member", name: "Updated Member" });
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
  });
});
