import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, ne, or, isNull, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { properties, requests, submissions, documents, reviews, auditEvents, user } from "@/db/schema";
import { AccessError, Actor, canEditSubmission, canReview, isTenant, publicRequest, requireAdminRole, requirePersonaRole } from "./policy";
import { invitationInput, propertyInput, submissionInput, uploadInput, documentKinds, reviewInput, tenantStartInput } from "./validation";
import { appUrl } from "./env";
import { sendEmail } from "./email";
import { deleteStaging, finalizeUpload, readDocument, signDownload, signUpload } from "./storage";
import { throttle } from "./rate-limit";

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export async function listProperties(actor: Actor) { requirePersonaRole(actor, "landlord"); return getDb().select().from(properties).where(eq(properties.landlordId, actor.id)).orderBy(desc(properties.createdAt)); }
export async function saveProperty(actor: Actor, input: unknown, propertyId?: string) {
  requirePersonaRole(actor, "landlord"); const value = propertyInput.parse(input);
  if (propertyId) {
    const [row] = await getDb().update(properties).set(value).where(and(eq(properties.id, propertyId), eq(properties.landlordId, actor.id))).returning();
    if (!row) throw new AccessError(); return row;
  }
  await throttle(`properties:${actor.id}`, 20);
  const [row] = await getDb().insert(properties).values({ ...value, landlordId: actor.id }).returning(); return row;
}
export async function listLandlordRequests(actor: Actor) {
  requirePersonaRole(actor, "landlord");
  return (await getDb().select().from(requests).where(eq(requests.landlordId, actor.id)).orderBy(desc(requests.createdAt))).map(publicRequest);
}
export async function getLandlordRequest(actor: Actor, id: string) {
  requirePersonaRole(actor, "landlord");
  const [row] = await getDb().select().from(requests).where(and(eq(requests.id, id), eq(requests.landlordId, actor.id)));
  if (!row) throw new AccessError(); return publicRequest(row);
}
async function deliverInvite(request: typeof requests.$inferSelect, token: string) {
  try {
    const messageId = await sendEmail({ to: request.tenantEmail, subject: "Your rental verification invitation", text: `You have been invited to verify your rental application for ${request.propertyName}.\n\nReview the request and consent information:\n${appUrl()}/invite/${token}\n\nThis link expires ${request.expiresAt.toISOString()}. Your documents are only available to the review team.`, key: `invite/${request.id}/${hashToken(token)}` });
    await getDb().update(requests).set({ deliveryStatus: "sent", emailMessageId: messageId }).where(and(eq(requests.id, request.id), eq(requests.tokenHash, hashToken(token))));
    return true;
  } catch {
    await getDb().update(requests).set({ deliveryStatus: "failed" }).where(and(eq(requests.id, request.id), eq(requests.tokenHash, hashToken(token))));
    return false;
  }
}
export async function inviteTenant(actor: Actor, input: unknown) {
  requirePersonaRole(actor, "landlord"); const value = invitationInput.parse(input);
  const [recipient] = await getDb().select({ role: user.role, persona: user.persona }).from(user).where(eq(user.email, value.tenantEmail));
  if (recipient && (recipient.role !== "member" || recipient.persona === "landlord")) throw new AccessError("Use an email registered as a tenant, or invite a new tenant email address.");
  if (value.tenantEmail === actor.email.toLowerCase()) throw new AccessError("Invite the tenant using their own email address.");
  await throttle(`invite:${actor.id}`, 10);
  const token = randomBytes(32).toString("base64url");
  const request = await getDb().transaction(async (tx) => {
    const [property] = await tx.select().from(properties).where(and(eq(properties.id, value.propertyId), eq(properties.landlordId, actor.id))).for("update");
    if (!property) throw new AccessError();
    const [row] = await tx.insert(requests).values({ propertyId: property.id, landlordId: actor.id, propertyName: property.name, propertyAddress: property.address, monthlyRent: value.monthlyRent, tenantName: value.tenantName, tenantEmail: value.tenantEmail, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + value.expiryDays * 86400000) }).returning();
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: row.id, action: "invitation.created" }); return row;
  });
  return { id: request.id, emailSent: await deliverInvite(request, token) };
}
export async function resendInvite(actor: Actor, id: string) {
  requirePersonaRole(actor, "landlord"); await throttle(`resend:${actor.id}:${id}`, 1);
  const token = randomBytes(32).toString("base64url");
  const [request] = await getDb().update(requests).set({ tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 7 * 86400000), deliveryStatus: "pending" }).where(and(eq(requests.id, id), eq(requests.landlordId, actor.id), eq(requests.status, "awaiting_tenant"))).returning();
  if (!request) throw new AccessError("Only unaccepted invitations can be resent.");
  await getDb().insert(auditEvents).values({ actorId: actor.id, requestId: id, action: "invitation.renewed" });
  return { id, emailSent: await deliverInvite(request, token) };
}
export async function invitationFor(actor: Actor, token: string) {
  requirePersonaRole(actor, "tenant"); if (!/^[\w-]{43}$/.test(token)) throw new AccessError("This invitation is invalid or has expired.");
  const [row] = await getDb().select().from(requests).where(eq(requests.tokenHash, hashToken(token)));
  if (!row || row.status !== "awaiting_tenant" || row.expiresAt <= new Date() || row.tenantEmail !== actor.email.toLowerCase()) throw new AccessError("This invitation is expired, already accepted, or belongs to another email address.");
  return { ...publicRequest(row), expiresAt: row.expiresAt };
}
export async function acceptInvitation(actor: Actor, token: string, consent: boolean) {
  requirePersonaRole(actor, "tenant"); if (!consent) throw new AccessError("Consent is required before starting the review.");
  await invitationFor(actor, token);
  return getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(requests).where(eq(requests.tokenHash, hashToken(token))).for("update");
    if (!row || row.status !== "awaiting_tenant" || row.expiresAt <= new Date() || row.tenantEmail !== actor.email.toLowerCase()) throw new AccessError();
    await tx.update(requests).set({ tenantId: actor.id, tokenHash: null, status: "in_progress" }).where(eq(requests.id, row.id));
    await tx.insert(submissions).values({ requestId: row.id, consentAt: new Date(), consentVersion: "2026-09-v1" });
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: row.id, action: "consent.accepted", metadata: { version: "2026-09-v1" } }); return row.id;
  });
}
export async function listTenantRequests(actor: Actor) { requirePersonaRole(actor, "tenant"); return (await getDb().select().from(requests).where(eq(requests.tenantId, actor.id)).orderBy(desc(requests.createdAt))).map(publicRequest); }
export async function listTenantSharedResults(actor: Actor) {
  requirePersonaRole(actor, "tenant");
  // Show only this tenant's shared results, never the bearer token or its hash.
  return getDb().select({
    id: requests.id, propertyName: requests.propertyName, propertyAddress: requests.propertyAddress,
    monthlyRent: requests.monthlyRent, result: requests.result, resultPublishedAt: requests.resultPublishedAt,
    expiresAt: requests.resultShareExpiresAt,
  }).from(requests).where(and(
    eq(requests.tenantId, actor.id), eq(requests.status, "complete"), isNotNull(requests.result),
    isNotNull(requests.resultShareTokenHash), isNotNull(requests.resultShareExpiresAt),
  )).orderBy(desc(requests.resultShareExpiresAt));
}
export async function startTenantVerification(actor: Actor, input: unknown) {
  requirePersonaRole(actor, "tenant");
  const { consent, ...value } = tenantStartInput.parse(input);
  await throttle(`tenant-start:${actor.id}`, 5);
  return getDb().transaction(async (tx) => {
    const [request] = await tx.insert(requests).values({ ...value, tenantId: actor.id, tenantEmail: actor.email.toLowerCase(), status: "in_progress", deliveryStatus: "not_applicable", expiresAt: new Date(), }).returning();
    await tx.insert(submissions).values({ requestId: request.id, legalName: value.tenantName, consentAt: new Date(), consentVersion: "2026-11-independent-v1" });
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: request.id, action: "tenant.verification_started", metadata: { consent: String(consent), version: "2026-11-independent-v1" } });
    return request.id;
  });
}
export async function tenantCase(actor: Actor, id: string) {
  requirePersonaRole(actor, "tenant");
  const [request] = await getDb().select().from(requests).where(and(eq(requests.id, id), eq(requests.tenantId, actor.id)));
  if (!request || !isTenant(actor, request)) throw new AccessError();
  const [[details], files, [review]] = await Promise.all([
    getDb().select().from(submissions).where(eq(submissions.requestId, id)),
    getDb().select({ id: documents.id, kind: documents.kind, filename: documents.filename, size: documents.size }).from(documents).where(and(eq(documents.requestId, id), eq(documents.state, "ready"))),
    getDb().select({ tenantMessage: reviews.tenantMessage }).from(reviews).where(eq(reviews.requestId, id)),
  ]);
  return { request: publicRequest(request), details, files, shareExpiresAt: request.resultShareExpiresAt, tenantMessage: request.status === "needs_information" ? review?.tenantMessage : undefined };
}
export async function saveSubmission(actor: Actor, id: string, input: unknown) {
  requirePersonaRole(actor, "tenant");
  const value = submissionInput.parse(input);
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || !isTenant(actor, request) || !canEditSubmission(request.status)) throw new AccessError();
    // Keep the original columns in sync for existing records and release compatibility.
    const firstReference = value.landlordReferences[0];
    await tx.update(submissions).set({ ...value, previousLandlordName: firstReference?.name || "", previousLandlordPhone: firstReference?.phone || "" }).where(eq(submissions.requestId, id));
  });
}
export async function beginUpload(actor: Actor, id: string, input: unknown) {
  requirePersonaRole(actor, "tenant");
  const value = uploadInput.parse(input); await throttle(`uploads:${actor.id}`, 10);
  const documentId = randomUUID();
  const stagingKey = `staging/${id}/${documentId}`;
  const objectKey = `documents/${id}/${documentId}`;
  const url = await signUpload(stagingKey, value.mimeType, value.size);
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || !isTenant(actor, request) || !canEditSubmission(request.status)) throw new AccessError();
    await tx.insert(documents).values({ ...value, id: documentId, requestId: id, tenantId: actor.id, stagingKey, objectKey });
  });
  return { id: documentId, url };
}
export async function completeUpload(actor: Actor, documentId: string) {
  requirePersonaRole(actor, "tenant");
  await getDb().transaction(async (tx) => {
    const [doc] = await tx.select().from(documents).where(eq(documents.id, documentId));
    if (!doc || doc.tenantId !== actor.id || doc.state !== "pending") throw new AccessError();
    const [request] = await tx.select().from(requests).where(eq(requests.id, doc.requestId)).for("update");
    if (!request || !isTenant(actor, request) || !canEditSubmission(request.status)) throw new AccessError();
    // Recheck after the request lock to make concurrent completion idempotent.
    const [current] = await tx.select().from(documents).where(eq(documents.id, documentId));
    if (current.state !== "pending") throw new AccessError("This upload has already been completed.");
    await finalizeUpload(doc);
    await tx.update(documents).set({ state: "superseded" }).where(and(eq(documents.requestId, doc.requestId), eq(documents.kind, doc.kind), eq(documents.state, "ready")));
    await tx.update(documents).set({ state: "ready" }).where(eq(documents.id, doc.id));
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: request.id, action: "document.uploaded", metadata: { documentId: doc.id } });
  });
  const [doc] = await getDb().select().from(documents).where(eq(documents.id, documentId));
  await deleteStaging(doc.stagingKey).catch(() => undefined); // Bucket lifecycle also expires staging objects.
}
export async function submitForReview(actor: Actor, id: string) {
  requirePersonaRole(actor, "tenant");
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || !isTenant(actor, request) || !canEditSubmission(request.status)) throw new AccessError();
    const [details] = await tx.select().from(submissions).where(eq(submissions.requestId, id));
    submissionInput.parse(details);
    const files = await tx.select().from(documents).where(and(eq(documents.requestId, id), eq(documents.state, "ready")));
    if (!documentKinds.every((kind) => files.some((file) => file.kind === kind))) throw new AccessError("Upload all three required documents before submitting.");
    await tx.update(requests).set({ status: "under_review", submittedAt: new Date() }).where(eq(requests.id, id));
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: id, action: "submission.received" });
  });
}
export async function closeRequest(actor: Actor, id: string, kind: "cancelled" | "withdrawn") {
  requirePersonaRole(actor, kind === "cancelled" ? "landlord" : "tenant");
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || !actor.emailVerified || (kind === "cancelled" ? request.landlordId !== actor.id : !isTenant(actor, request)) || ["complete", "cancelled", "withdrawn"].includes(request.status)) throw new AccessError();
    await tx.update(requests).set({ status: kind, tokenHash: null }).where(eq(requests.id, id));
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: id, action: `request.${kind}` });
  });
}
export async function reviewQueue(actor: Actor) {
  requireAdminRole(actor);
  return (await getDb().select().from(requests).where(and(inArray(requests.status, ["under_review", "needs_information", "complete"]), or(isNull(requests.landlordId), ne(requests.landlordId, actor.id)), ne(requests.tenantId, actor.id))).orderBy(desc(requests.submittedAt))).map(publicRequest);
}
export async function adminCase(actor: Actor, id: string) {
  requireAdminRole(actor);
  const [request] = await getDb().select().from(requests).where(eq(requests.id, id));
  if (!request || request.landlordId === actor.id || request.tenantId === actor.id || !["under_review", "needs_information", "complete"].includes(request.status)) throw new AccessError();
  const [[details], files, [review], audit] = await Promise.all([
    getDb().select().from(submissions).where(eq(submissions.requestId, id)),
    getDb().select({ id: documents.id, kind: documents.kind, filename: documents.filename, size: documents.size }).from(documents).where(and(eq(documents.requestId, id), eq(documents.state, "ready"))),
    getDb().select().from(reviews).where(eq(reviews.requestId, id)),
    getDb().select({ id: auditEvents.id, action: auditEvents.action, createdAt: auditEvents.createdAt }).from(auditEvents).where(eq(auditEvents.requestId, id)).orderBy(desc(auditEvents.createdAt)).limit(50),
  ]);
  return { request: publicRequest(request), details, files, review, audit };
}
async function authorizeDocument(actor: Actor, id: string, action: string) {
  requireAdminRole(actor);
  const [doc] = await getDb().select().from(documents).where(and(eq(documents.id, id), eq(documents.state, "ready")));
  if (!doc) throw new AccessError();
  await adminCase(actor, doc.requestId);
  await getDb().insert(auditEvents).values({ actorId: actor.id, requestId: doc.requestId, action, metadata: { documentId: id } });
  return doc;
}
export async function documentDownload(actor: Actor, id: string) {
  const doc = await authorizeDocument(actor, id, "document.download_authorized");
  return signDownload(doc.objectKey, doc.filename);
}
export async function documentPreview(actor: Actor, id: string) {
  const doc = await authorizeDocument(actor, id, "document.preview_authorized");
  if (!["application/pdf", "image/jpeg", "image/png"].includes(doc.mimeType)) throw new AccessError("This document type cannot be previewed.");
  return { body: await readDocument(doc.objectKey, doc.size), mimeType: doc.mimeType };
}
export async function publishReview(actor: Actor, id: string, input: unknown) {
  requireAdminRole(actor); const value = reviewInput.parse(input);
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || request.landlordId === actor.id || request.tenantId === actor.id || !canReview(request.status)) throw new AccessError();
    const record = { requestId: id, reviewerId: actor.id, internalNotes: value.internalNotes, tenantMessage: value.tenantMessage };
    await tx.insert(reviews).values(record).onConflictDoUpdate({ target: reviews.requestId, set: record });
    await tx.update(requests).set(value.outcome === "needs_information" ? { status: "needs_information" } : { status: "complete", result: value.outcome, resultPublishedAt: new Date() }).where(eq(requests.id, id));
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: id, action: value.outcome === "needs_information" ? "review.information_requested" : "result.published" });
  });
  return notifyReview(actor, id);
}
export async function notifyReview(actor: Actor, id: string) {
  await adminCase(actor, id);
  const [request] = await getDb().select().from(requests).where(eq(requests.id, id));
  const [landlord] = request.landlordId ? await getDb().select().from(user).where(eq(user.id, request.landlordId)) : [];
  if (!["complete", "needs_information"].includes(request.status)) throw new AccessError();
  try {
    await throttle(`notify:${actor.id}:${id}:${request.status}`, 1);
    const tenantOnly = request.status === "needs_information" || !landlord;
    await sendEmail({ to: tenantOnly ? request.tenantEmail : landlord!.email, subject: "Your rental verification has an update", text: `Sign in to view an update to your rental verification:\n${appUrl()}${tenantOnly ? `/tenant/${id}` : `/dashboard/requests/${id}`}`, key: `update/${id}/${request.updatedAt.getTime()}` });
    await getDb().insert(auditEvents).values({ actorId: actor.id, requestId: id, action: "notification.accepted_by_provider" }); return true;
  } catch {
    await getDb().insert(auditEvents).values({ actorId: actor.id, requestId: id, action: "notification.failed" }); return false;
  }
}
export async function shareTenantResult(actor: Actor, id: string, consent: boolean) {
  requirePersonaRole(actor, "tenant");
  if (!consent) throw new AccessError("Confirm what you want to share first.");
  await throttle(`result-share:${actor.id}`, 10);
  const token = randomBytes(32).toString("base64url");
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || !isTenant(actor, request) || request.status !== "complete" || !request.result) throw new AccessError("Only your completed results can be shared.");
    await tx.update(requests).set({ resultShareTokenHash: hashToken(token), resultShareExpiresAt: new Date(Date.now() + 7 * 86400000) }).where(eq(requests.id, id));
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: id, action: "result.sharing_enabled" });
  });
  return `${appUrl()}/results/${token}`;
}
export async function revokeTenantResult(actor: Actor, id: string) {
  requirePersonaRole(actor, "tenant");
  await getDb().transaction(async (tx) => {
    const [request] = await tx.select().from(requests).where(eq(requests.id, id)).for("update");
    if (!request || !isTenant(actor, request)) throw new AccessError();
    await tx.update(requests).set({ resultShareTokenHash: null, resultShareExpiresAt: null }).where(eq(requests.id, id));
    await tx.insert(auditEvents).values({ actorId: actor.id, requestId: id, action: "result.sharing_revoked" });
  });
}
export async function sharedTenantResult(token: string) {
  if (!/^[\w-]{43}$/.test(token)) throw new AccessError();
  const [request] = await getDb().select({ tenantName: requests.tenantName, propertyName: requests.propertyName, propertyAddress: requests.propertyAddress, monthlyRent: requests.monthlyRent, result: requests.result, resultPublishedAt: requests.resultPublishedAt, expiresAt: requests.resultShareExpiresAt, landlordId: requests.landlordId }).from(requests).where(and(eq(requests.resultShareTokenHash, hashToken(token)), eq(requests.status, "complete")));
  if (!request || !request.result || !request.expiresAt || request.expiresAt <= new Date()) throw new AccessError();
  const { landlordId, ...result } = request;
  return { ...result, tenantInitiated: landlordId === null };
}
