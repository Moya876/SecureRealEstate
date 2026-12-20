import { personaFor, type Persona } from "./personas";
export class AccessError extends Error { constructor(message = "You cannot access this request.") { super(message); } }
export type Actor = { id: string; email: string; role: string; persona?: string | null; emailVerified: boolean };
export function requirePersonaRole(actor: Actor, persona: Persona) { if (!actor.emailVerified || personaFor(actor) !== persona) throw new AccessError(`This action requires a ${persona} account.`); }
export function isTenant(actor: Actor, request: { tenantId: string | null }) { return actor.emailVerified && personaFor(actor) === "tenant" && actor.id === request.tenantId; }
export function canEditSubmission(status: string) { return ["in_progress", "needs_information"].includes(status); }
export function canReview(status: string) { return ["under_review", "needs_information"].includes(status); }
export function requireAdminRole(actor: Actor) { if (!actor.emailVerified || actor.role !== "admin") throw new AccessError("Reviewer access is required."); }
export function publicRequest<T extends { id: string; propertyId: string | null; propertyName: string; propertyAddress: string; monthlyRent: number; tenantName: string; status: string; result: string | null; deliveryStatus: string; createdAt: Date; resultPublishedAt: Date | null }>(r: T) {
  // Explicit projection; private submissions, storage keys and review notes never leave this boundary.
  return { id: r.id, propertyId: r.propertyId, propertyName: r.propertyName, propertyAddress: r.propertyAddress, monthlyRent: r.monthlyRent, tenantName: r.tenantName, status: r.status, result: r.result, deliveryStatus: r.deliveryStatus, createdAt: r.createdAt, resultPublishedAt: r.resultPublishedAt };
}
