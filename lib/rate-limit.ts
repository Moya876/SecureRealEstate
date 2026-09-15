import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimit } from "@/db/schema";
import { AccessError } from "./policy";
export async function throttle(key: string, maximum: number, windowMs = 60000) {
  const now = Date.now();
  const [row] = await getDb().insert(rateLimit).values({ key: `app:${key}`, count: 1, lastRequest: now }).onConflictDoUpdate({ target: rateLimit.key, set: {
    count: sql`case when ${rateLimit.lastRequest} < ${now - windowMs} then 1 else ${rateLimit.count} + 1 end`,
    lastRequest: sql`case when ${rateLimit.lastRequest} < ${now - windowMs} then ${now} else ${rateLimit.lastRequest} end`,
  } }).returning();
  if (row.count > maximum) throw new AccessError("Too many attempts. Please try again shortly.");
}
