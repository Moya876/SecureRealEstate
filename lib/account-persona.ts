import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { auditEvents, user } from "@/db/schema";
import { AccessError, type Actor } from "./policy";

export async function assignAccountPersona(actor: Actor, input: unknown) {
  if (!actor.emailVerified) throw new AccessError("Verify your email first.");
  const persona = z.enum(["tenant", "landlord"]).parse(input);
  return getDb().transaction(async (tx) => {
    const [account] = await tx.select().from(user).where(eq(user.id, actor.id)).for("update");
    if (!account?.emailVerified || account.role !== "member" || account.persona !== null) throw new AccessError("This account already has an assigned persona. Use a separate email for another persona.");
    const [updated] = await tx.update(user).set({ persona }).where(eq(user.id, account.id)).returning();
    await tx.insert(auditEvents).values({ actorId: actor.id, action: "account.persona_assigned", metadata: { persona } });
    return updated;
  });
}
