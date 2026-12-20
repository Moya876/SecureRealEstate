"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { requireSessionUser, requireUser } from "@/lib/session";
import { assignAccountPersona } from "@/lib/account-persona";
import { dashboardFor } from "@/lib/personas";
import { AccessError } from "@/lib/policy";
import * as rental from "@/lib/rental";
import { removeAccountPhoto, saveAccountPhoto, saveAccountProfile } from "@/lib/profile";
import { markAllNotificationsRead, setNotificationRead } from "@/lib/notifications";
import { safeReturnPath, submissionFormInput } from "@/lib/validation";
import { validationMessage } from "@/lib/validation-message";
export type ActionState = { error?: string; message?: string; redirectTo?: string; shareUrl?: string; shareExpiresAt?: string | null };
export async function personaAction(_: ActionState, data: FormData) {
  return run(async () => {
    const updated = await assignAccountPersona(await requireSessionUser("/choose-persona"), data.get("persona"));
    const next = safeReturnPath(data.get("next"));
    const destination = updated.persona === "tenant" && /^\/(tenant|invite)(\/|\?|$)/.test(next) ? next : updated.persona === "landlord" && /^\/dashboard(\/|\?|$)/.test(next) && !next.startsWith("/dashboard/admin") ? next : dashboardFor(updated);
    return { redirectTo: destination };
  });
}
async function run(work: () => Promise<ActionState>): Promise<ActionState> {
  try { const result = await work(); revalidatePath("/dashboard", "layout"); revalidatePath("/tenant", "layout"); revalidatePath("/account", "layout"); revalidatePath("/notifications", "layout"); return result; }
  catch (error) { unstable_rethrow(error); if (error instanceof ZodError) return { error: validationMessage(error) }; if (error instanceof AccessError) return { error: error.message }; return { error: "We could not save this change. Check your connection and try again." }; }
}
export async function notificationAction(_: ActionState, data: FormData) {
  return run(async () => {
    const actor = await requireUser("/notifications");
    const intent = data.get("intent");
    if (intent === "all") { await markAllNotificationsRead(actor); return { message: "All current notifications marked as read." }; }
    if (intent !== "read" && intent !== "unread") throw new AccessError("Choose a valid notification action.");
    await setNotificationRead(actor, String(data.get("id")), intent === "read");
    return { message: intent === "read" ? "Marked as read." : "Marked unread." };
  });
}
export async function profileAction(_: ActionState, data: FormData) {
  return run(async () => { await saveAccountProfile(await requireUser("/account"), Object.fromEntries(data)); return { message: "Your contact details have been saved." }; });
}
export async function profilePhotoAction(_: ActionState, data: FormData) {
  return run(async () => {
    const actor = await requireUser("/account");
    if (data.get("intent") === "remove") { await removeAccountPhoto(actor); return { message: "Your profile photo has been removed." }; }
    const photo = data.get("photo");
    if (!(photo instanceof File)) throw new AccessError("Choose a JPG or PNG photo first.");
    await saveAccountPhoto(actor, photo);
    return { message: "Your profile photo has been saved." };
  });
}
export async function propertyAction(_: ActionState, data: FormData) { return run(async () => { await rental.saveProperty(await requireUser(), Object.fromEntries(data), String(data.get("id") || "") || undefined); return { redirectTo: "/dashboard/properties" }; }); }
export async function startTenantAction(_: ActionState, data: FormData) { return run(async () => { const id = await rental.startTenantVerification(await requireUser("/tenant/new"), { ...Object.fromEntries(data), consent: data.get("consent") === "on" }); return { redirectTo: `/tenant/${id}` }; }); }
export async function shareResultAction(_: ActionState, data: FormData) { return run(async () => {
  const actor = await requireUser(); const id = String(data.get("id"));
  if (data.get("intent") === "revoke") { await rental.revokeTenantResult(actor, id); return { message: "The sharing link has been revoked.", shareExpiresAt: null }; }
  const shareUrl = await rental.shareTenantResult(actor, id, data.get("consent") === "on");
  const shared = await rental.sharedTenantResult(shareUrl.split("/").pop()!);
  return { shareUrl, shareExpiresAt: shared.expiresAt!.toISOString() };
}); }
export async function inviteAction(_: ActionState, data: FormData) { return run(async () => { const result = await rental.inviteTenant(await requireUser(), Object.fromEntries(data)); return { redirectTo: `/dashboard/requests/${result.id}?notice=${result.emailSent ? "invited" : "email-failed"}` }; }); }
export async function resendAction(_: ActionState, data: FormData) { return run(async () => { const result = await rental.resendInvite(await requireUser(), String(data.get("id"))); return { message: result.emailSent ? "A new invitation was accepted by the email provider." : "The request is saved, but the email could not be sent. Please retry." }; }); }
export async function consentAction(_: ActionState, data: FormData) { return run(async () => { const id = await rental.acceptInvitation(await requireUser(), String(data.get("token")), data.get("consent") === "on"); return { redirectTo: `/tenant/${id}` }; }); }
export async function submissionAction(_: ActionState, data: FormData) { return run(async () => { await rental.saveSubmission(await requireUser(), String(data.get("id")), submissionFormInput(data)); return { message: "Your details have been saved." }; }); }
export async function submitAction(_: ActionState, data: FormData) { return run(async () => { await rental.submitForReview(await requireUser(), String(data.get("id"))); return { message: "Your submission is now with the review team." }; }); }
export async function cancelAction(_: ActionState, data: FormData) { return run(async () => { await rental.closeRequest(await requireUser(), String(data.get("id")), "cancelled"); return { message: "Request cancelled." }; }); }
export async function withdrawAction(_: ActionState, data: FormData) { return run(async () => { await rental.closeRequest(await requireUser(), String(data.get("id")), "withdrawn"); return { message: "Request withdrawn. Review and uploads are closed." }; }); }
export async function reviewAction(_: ActionState, data: FormData) { return run(async () => { const sent = await rental.publishReview(await requireUser(), String(data.get("id")), Object.fromEntries(data)); return { message: sent ? "Review saved and notification accepted by the email provider." : "Review saved. The notification failed; use Retry notification." }; }); }
export async function notifyAction(_: ActionState, data: FormData) { return run(async () => ({ message: await rental.notifyReview(await requireUser(), String(data.get("id"))) ? "Notification accepted by the email provider." : "Notification failed. Please retry later." })); }
