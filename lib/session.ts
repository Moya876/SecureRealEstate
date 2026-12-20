import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { authConfigured } from "./env";
import { dashboardFor, personaFor, type Persona } from "./personas";
export async function optionalUser() {
  if (!authConfigured()) return null;
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user.emailVerified ? { ...session.user, role: session.user.role || "member" } : null;
}
export async function requireSessionUser(returnTo = "/dashboard") {
  if (!authConfigured()) redirect("/setup");
  const actor = await optionalUser();
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return actor;
}
export async function requireUser(returnTo = "/dashboard") {
  const actor = await requireSessionUser(returnTo);
  if (!personaFor(actor)) redirect(`/choose-persona?next=${encodeURIComponent(returnTo)}`);
  return actor;
}
export async function requirePersona(persona: Persona, returnTo = "/dashboard") {
  const actor = await requireUser(returnTo);
  if (personaFor(actor) !== persona) redirect(dashboardFor(actor));
  return actor;
}
export async function requireAdmin() { return requirePersona("admin", "/dashboard/admin"); }
