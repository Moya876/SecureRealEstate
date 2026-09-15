import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { authConfigured } from "./env";
export async function requireUser(returnTo = "/dashboard") {
  if (!authConfigured()) redirect("/setup");
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user || !session.user.emailVerified) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return { ...session.user, role: session.user.role || "member" };
}
export async function requireAdmin() { const actor = await requireUser(); if (actor.role !== "admin") redirect("/dashboard"); return actor; }
