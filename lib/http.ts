import { headers } from "next/headers";
import { ZodError } from "zod";
import { getAuth } from "./auth";
import { appUrl } from "./env";
import { AccessError } from "./policy";
import { personaFor } from "./personas";
import { validationMessage } from "./validation-message";
export async function apiActor(request: Request, mutate = false) {
  if (mutate && request.headers.get("origin") !== appUrl()) throw new AccessError("Invalid request origin.");
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user.emailVerified) throw new AccessError("Sign in with a verified email address.");
  const actor = { ...session.user, role: session.user.role || "member" };
  if (!personaFor(actor)) throw new AccessError("Choose your account persona before continuing.");
  return actor;
}
export function apiError(error: unknown) { return Response.json({ error: error instanceof AccessError ? error.message : error instanceof ZodError ? validationMessage(error) : "The request could not be completed." }, { status: error instanceof AccessError ? 403 : error instanceof ZodError ? 400 : 503 }); }
