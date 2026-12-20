import { randomUUID } from "node:crypto";
import type { LandlordReference } from "@/lib/validation";
import { bigint, boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
const id = () => text("id").primaryKey().$defaultFn(randomUUID);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());
export const user = pgTable("auth_user", {
  id: id(), name: text("name").notNull(), email: text("email").notNull().unique(), emailVerified: boolean("email_verified").notNull().default(false), image: text("image"),
  role: text("role").notNull().default("member"), persona: text("persona", { enum: ["tenant", "landlord"] }), createdAt: createdAt(), updatedAt: updatedAt(),
});
export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  phone: text("phone").notNull().default(""), additionalPhone: text("additional_phone").notNull().default(""),
  address: text("address").notNull().default(""),
  photoKey: text("photo_key").unique(), photoMimeType: text("photo_mime_type"), photoSize: integer("photo_size"),
  updatedAt: updatedAt(),
});
export const session = pgTable("auth_session", {
  id: id(), token: text("token").notNull().unique(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  ipAddress: text("ip_address"), userAgent: text("user_agent"), createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index("session_user_idx").on(t.userId)]);
export const account = pgTable("auth_account", {
  id: id(), accountId: text("account_id").notNull(), providerId: text("provider_id").notNull(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"), refreshToken: text("refresh_token"), idToken: text("id_token"), accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }), refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"), password: text("password"), createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index("account_user_idx").on(t.userId), uniqueIndex("account_provider_unique").on(t.providerId, t.accountId)]);
export const verification = pgTable("auth_verification", {
  id: id(), identifier: text("identifier").notNull(), value: text("value").notNull(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);
export const rateLimit = pgTable("auth_rate_limit", { id: id(), key: text("key").notNull().unique(), count: integer("count").notNull(), lastRequest: bigint("last_request", { mode: "number" }).notNull() });
export const requestStatus = pgEnum("request_status", ["awaiting_tenant", "in_progress", "under_review", "needs_information", "complete", "cancelled", "withdrawn"]);
export const verificationResult = pgEnum("verification_result", ["meets_requirement", "does_not_meet", "unable_to_verify"]);
export const documentKind = pgEnum("document_kind", ["identity", "employment", "bank_statement"]);
export const properties = pgTable("properties", {
  id: id(), landlordId: text("landlord_id").notNull().references(() => user.id), name: text("name").notNull(), address: text("address").notNull(), monthlyRent: integer("monthly_rent").notNull(), unit: text("unit").notNull().default(""), createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index("properties_landlord_idx").on(t.landlordId)]);
export const requests = pgTable("verification_requests", {
  id: id(), propertyId: text("property_id").references(() => properties.id), landlordId: text("landlord_id").references(() => user.id), tenantId: text("tenant_id").references(() => user.id), tenantName: text("tenant_name").notNull(), tenantEmail: text("tenant_email").notNull(),
  resultShareTokenHash: text("result_share_token_hash").unique(), resultShareExpiresAt: timestamp("result_share_expires_at", { withTimezone: true }),
  // Property and rent snapshots keep previous verification results stable after edits.
  propertyName: text("property_name").notNull(), propertyAddress: text("property_address").notNull(), monthlyRent: integer("monthly_rent").notNull(), status: requestStatus("status").notNull().default("awaiting_tenant"), tokenHash: text("token_hash").unique(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  deliveryStatus: text("delivery_status").notNull().default("pending"), emailMessageId: text("email_message_id"), result: verificationResult("result"), resultPublishedAt: timestamp("result_published_at", { withTimezone: true }), submittedAt: timestamp("submitted_at", { withTimezone: true }), createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [index("requests_landlord_idx").on(t.landlordId), index("requests_tenant_idx").on(t.tenantId), index("requests_property_idx").on(t.propertyId), index("requests_status_idx").on(t.status)]);
export const submissions = pgTable("tenant_submissions", {
  landlordReferences: jsonb("landlord_references").$type<LandlordReference[]>().notNull().default([]),
  requestId: text("request_id").primaryKey().references(() => requests.id, { onDelete: "cascade" }), consentAt: timestamp("consent_at", { withTimezone: true }).notNull(), consentVersion: text("consent_version").notNull(),
  legalName: text("legal_name").notNull().default(""), phone: text("phone").notNull().default(""), currentAddress: text("current_address").notNull().default(""), employmentStatus: text("employment_status").notNull().default(""), employerName: text("employer_name").notNull().default(""), employerEmail: text("employer_email").notNull().default(""), previousLandlordName: text("previous_landlord_name").notNull().default(""), previousLandlordPhone: text("previous_landlord_phone").notNull().default(""), updatedAt: updatedAt(),
});
export const documents = pgTable("documents", {
  id: id(), requestId: text("request_id").notNull().references(() => requests.id, { onDelete: "cascade" }), tenantId: text("tenant_id").notNull().references(() => user.id), kind: documentKind("kind").notNull(), filename: text("filename").notNull(), mimeType: text("mime_type").notNull(), size: integer("size").notNull(), stagingKey: text("staging_key").notNull().unique(), objectKey: text("object_key").notNull().unique(), state: text("state").notNull().default("pending"), createdAt: createdAt(),
}, (t) => [index("documents_request_idx").on(t.requestId)]);
export const reviews = pgTable("reviews", {
  requestId: text("request_id").primaryKey().references(() => requests.id, { onDelete: "cascade" }), reviewerId: text("reviewer_id").notNull().references(() => user.id), internalNotes: text("internal_notes").notNull().default(""), tenantMessage: text("tenant_message").notNull().default(""), updatedAt: updatedAt(),
});
export const auditEvents = pgTable("audit_events", {
  id: id(), actorId: text("actor_id").notNull().references(() => user.id), requestId: text("request_id").references(() => requests.id), action: text("action").notNull(), metadata: jsonb("metadata").$type<Record<string, string>>().notNull().default({}), createdAt: createdAt(),
}, (t) => [index("audit_request_idx").on(t.requestId)]);
export const notificationReads = pgTable("notification_reads", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  eventId: text("event_id").notNull().references(() => auditEvents.id, { onDelete: "cascade" }),
  readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.eventId] }), index("notification_reads_event_idx").on(t.eventId)]);
