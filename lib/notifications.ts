import "server-only";
import { and, count, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { auditEvents, notificationReads, requests } from "@/db/schema";
import { personaFor } from "./personas";
import { AccessError, type Actor } from "./policy";

const invitationActions = ["invitation.created", "invitation.renewed"];
const tenantActions = ["submission.received", "review.information_requested", "result.published", "request.cancelled"];
const landlordActions = ["consent.accepted", "submission.received", "review.information_requested", "result.published", "request.withdrawn"];
const pageSize = 25;

function verified(actor: Actor) {
  if (!actor.emailVerified || !personaFor(actor)) throw new AccessError("Sign in and choose your account persona first.");
}
function eligibleEvents(actor: Actor, now = new Date()) {
  const persona = personaFor(actor);
  if (persona === "tenant") return or(
    and(eq(requests.tenantId, actor.id), inArray(auditEvents.action, tenantActions)),
    and(eq(requests.tenantEmail, actor.email.toLowerCase()), isNull(requests.tenantId), eq(requests.status, "awaiting_tenant"), gt(requests.expiresAt, now), inArray(auditEvents.action, invitationActions)),
  )!;
  if (persona === "landlord") return and(eq(requests.landlordId, actor.id), inArray(auditEvents.action, landlordActions))!;
  if (persona === "admin") return and(
    or(isNull(requests.landlordId), ne(requests.landlordId, actor.id)), ne(requests.tenantId, actor.id),
    inArray(requests.status, ["under_review", "needs_information", "complete"]), eq(auditEvents.action, "submission.received"),
  )!;
  throw new AccessError("Choose your account persona first.");
}
function readJoin(actor: Actor) {
  return and(eq(notificationReads.eventId, auditEvents.id), eq(notificationReads.userId, actor.id));
}
async function countsFor(actor: Actor, now: Date) {
  const [counts] = await getDb().select({
    total: count(), unread: sql<number>`count(*) filter (where ${notificationReads.readAt} is null)`.mapWith(Number),
  }).from(auditEvents).innerJoin(requests, eq(auditEvents.requestId, requests.id))
    .leftJoin(notificationReads, readJoin(actor)).where(eligibleEvents(actor, now));
  return counts;
}
export async function getNotificationCounts(actor: Actor) {
  verified(actor);
  return countsFor(actor, new Date());
}

export async function listNotifications(actor: Actor, options: { unreadOnly?: boolean; page?: number } = {}) {
  verified(actor);
  const now = new Date();
  const counts = await countsFor(actor, now);
  const total = options.unreadOnly ? counts.unread : counts.total;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requestedPage = Number.isSafeInteger(options.page) ? options.page! : 1;
  const page = Math.max(1, Math.min(requestedPage, pageCount));
  const rows = await getDb().select({
    id: auditEvents.id, action: auditEvents.action, createdAt: auditEvents.createdAt,
    requestId: requests.id, propertyName: requests.propertyName,
    tenantId: requests.tenantId, landlordId: requests.landlordId, readAt: notificationReads.readAt,
  }).from(auditEvents).innerJoin(requests, eq(auditEvents.requestId, requests.id))
    .leftJoin(notificationReads, readJoin(actor))
    .where(and(eligibleEvents(actor, now), ...(options.unreadOnly ? [isNull(notificationReads.readAt)] : [])))
    .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id)).limit(pageSize).offset((page - 1) * pageSize);
  const items = rows.flatMap((row) => {
    const invitation = invitationActions.includes(row.action);
    const audience = personaFor(actor) === "admin" ? "reviewer" : personaFor(actor);
    const copy: Record<string, [string, string]> = audience === "tenant" ? {
      "invitation.created": ["New verification invitation", "Open the latest invitation email to review and accept this request."],
      "invitation.renewed": ["Invitation renewed", "Use the new link in your latest invitation email to accept this request."],
      "submission.received": ["Application submitted", "Your application is with the review team."],
      "review.information_requested": ["More information needed", "Open your application to see what the review team needs."],
      "result.published": ["Verification complete", "Your final result is ready to view."],
      "request.cancelled": ["Request cancelled", "The landlord has cancelled this verification request."],
    } : audience === "landlord" ? {
      "consent.accepted": ["Invitation accepted", "The tenant has accepted your invitation and can complete their application."],
      "submission.received": ["Application submitted", "The tenant has submitted their application for review."],
      "review.information_requested": ["Review awaiting information", "The review team is waiting for additional information from the tenant."],
      "result.published": ["Verification complete", "A final result is ready to view."],
      "request.withdrawn": ["Application withdrawn", "The tenant has withdrawn this application."],
    } : { "submission.received": ["Application ready for review", "Open the review workspace to inspect this application."] };
    const message = copy[row.action];
    if (!message) return [];
    const base = audience === "tenant" ? "/tenant" : audience === "landlord" ? "/dashboard/requests" : "/dashboard/admin";
    // Only this explicit projection reaches the UI. Audit metadata and private review details stay server-side.
    return [{ id: row.id, title: message[0], description: `${row.propertyName}: ${message[1]}`, href: invitation ? null : `${base}/${row.requestId}`, createdAt: row.createdAt, readAt: row.readAt }];
  });
  return { items, ...counts, page, pageCount };
}

export async function setNotificationRead(actor: Actor, eventId: string, read: boolean) {
  verified(actor);
  z.string().uuid().parse(eventId);
  const [event] = await getDb().select({ id: auditEvents.id }).from(auditEvents)
    .innerJoin(requests, eq(auditEvents.requestId, requests.id)).where(and(eq(auditEvents.id, eventId), eligibleEvents(actor))).limit(1);
  if (!event) throw new AccessError("You cannot access this notification.");
  if (read) await getDb().insert(notificationReads).values({ userId: actor.id, eventId }).onConflictDoNothing();
  else await getDb().delete(notificationReads).where(and(eq(notificationReads.userId, actor.id), eq(notificationReads.eventId, eventId)));
}
export async function markAllNotificationsRead(actor: Actor) {
  verified(actor);
  await getDb().insert(notificationReads).select(
    getDb().select({ userId: sql<string>`${actor.id}`.as("user_id"), eventId: auditEvents.id, readAt: sql<Date>`now()`.as("read_at") })
      .from(auditEvents).innerJoin(requests, eq(auditEvents.requestId, requests.id)).where(eligibleEvents(actor)),
  ).onConflictDoNothing();
}
