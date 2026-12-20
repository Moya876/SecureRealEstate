import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import Link from "next/link";
import { requirePersona } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { startTenantAction } from "@/app/actions";

export default async function Page() {
  const actor = await requirePersona("tenant", "/tenant/new");
  return <div className="narrow-content">
    <Link href="/tenant">← My applications</Link>
    <div className="form-heading spaced"><p className="eyebrow">Tenant verification · Free during testing</p><h1>Start your verification</h1><p>No landlord invitation is needed. Tell us which property and monthly rent you want reviewed, then add your details and documents.</p></div>
    <ActionForm action={startTenantAction} label="Start free verification">
      <RequiredFieldsNote /><div className="stack-form">
        <label><span>Your name<RequiredMark /></span><input name="tenantName" required minLength={2} maxLength={120} defaultValue={actor.name} autoComplete="name" /></label>
        <label><span>Property name or description<RequiredMark /></span><input name="propertyName" required minLength={2} maxLength={120} placeholder="e.g. Two-bedroom apartment in Kingston" /></label>
        <label><span>Property address<RequiredMark /></span><input name="propertyAddress" required minLength={5} maxLength={300} /></label>
        <label><span>Proposed monthly rent (JMD)<RequiredMark /></span><input name="monthlyRent" type="number" required min={1} max={100000000} step={1} /></label>
      </div>
      <p className="form-note">These property details are supplied by you and have not been confirmed by a landlord. The review applies only to this property and rent; it does not establish eligibility for every property.</p>
      <label className="consent-row"><input type="checkbox" name="consent" required /><span><RequiredMark /> I consent to authorized reviewers checking the information and documents I submit for this rental verification. My private documents will not be shared with landlords. I can withdraw an active application and choose whether to share my final result. <Link href="/privacy">Read the privacy information</Link>.</span></label>
    </ActionForm>
  </div>;
}
