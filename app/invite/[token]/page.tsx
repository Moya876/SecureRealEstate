import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import Link from "next/link";
import { requirePersona } from "@/lib/session";
import { invitationFor } from "@/lib/rental";
import { AccessError } from "@/lib/policy";
import { money, date } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { consentAction } from "@/app/actions";
import { Brand } from "@/components/brand";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params; const actor = await requirePersona("tenant", `/invite/${token}`);
  const request = await invitationFor(actor, token).catch((e) => { if (e instanceof AccessError) return null; throw e; });
  if (!request) return <main className="content-page"><Brand /><h1 className="spaced">Invitation unavailable</h1><p>This link may have expired or already been accepted. Make sure you signed in with the email address that received the invitation.</p><Link href="/tenant">My submissions →</Link></main>;
  return <main className="form-page"><Brand /><div className="form-heading spaced"><p className="eyebrow">Private rental verification</p><h1>Review your invitation</h1><p>{request.propertyName}<br />{request.propertyAddress}</p><strong>{money(request.monthlyRent)}</strong><p>Expires {date(request.expiresAt)}</p></div><ActionForm action={consentAction} label="Accept and continue"><input type="hidden" name="token" value={token} /><h2>Your information and consent</h2><RequiredFieldsNote /><p>Authorized reviewers will use your identity, employment, bank and reference information to evaluate this rental application. They may contact the employer and previous landlord you provide.</p><p>The landlord receives only the status and property-specific result. Source documents, exact income, bank details and internal review notes are not shared.</p><p>You can withdraw while the application is active. <Link href="/privacy">Read about privacy</Link>.</p><label className="confirmation-check"><input name="consent" type="checkbox" required /><span><RequiredMark /> I authorize the review team to review my documents and contact my references for this application. I understand what the landlord will receive.</span></label></ActionForm></main>;
}
