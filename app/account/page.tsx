import { personaFor } from "@/lib/personas";
import Image from "next/image";
import Link from "next/link";
import { profileAction, profilePhotoAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ProfilePhotoInput } from "@/components/profile-photo-input";
import { getAccountProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const actor = await requireUser("/account");
  const profile = await getAccountProfile(actor);
  const initials = profile.name.trim().split(/\s+/).slice(0, 2).map((name) => name[0]).join("").toUpperCase();
  return <div className="narrow-content section-stack">
    <div><p className="eyebrow">My account</p><h1>Profile settings</h1><p className="page-subtitle">Keep your contact details up to date and manage your profile photo.</p></div>
    <section className="form-card"><h2>Account details</h2><p className="helper">Your account type is fixed for this email address.</p><dl className="details-grid"><div><dt>Account type</dt><dd>{personaFor(actor) === "admin" ? "Admin / Reviewer" : personaFor(actor) === "tenant" ? "Tenant" : "Landlord"}</dd></div><div><dt>Name</dt><dd>{profile.name}</dd></div><div><dt>Email</dt><dd>{profile.email}</dd></div></dl></section>
    <ActionForm action={profileAction} label="Save contact details">
      <h2>Contact information</h2><p>These details are private to your account. Update an application separately if its contact details change.</p>
      <div className="form-section">
        <label>Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={40} defaultValue={profile.phone} /></label>
        <label>Additional phone number<input name="additionalPhone" type="tel" maxLength={40} defaultValue={profile.additionalPhone} /></label>
      </div>
      <label>Address<textarea name="address" autoComplete="street-address" maxLength={300} rows={3} defaultValue={profile.address} /></label>
      <p className="helper">Contact fields are optional. Clear a field to remove its saved value.</p>
    </ActionForm>
    <section className="form-card">
      <h2>Profile photo</h2>
      <div className="account-photo-preview">{profile.photoVersion
        ? <Image className="account-photo" src={`/api/account/photo?v=${profile.photoVersion}`} alt="Your profile photo" width={96} height={96} unoptimized />
        : <div className="account-photo-placeholder" aria-label="No profile photo">{initials || "SH"}</div>}
        <p>Your photo is optional and visible only to you. It is not included in verification results or shared links.</p>
      </div>
      <ActionForm action={profilePhotoAction} label={profile.photoVersion ? "Replace photo" : "Upload photo"} className="compact-action">
        <ProfilePhotoInput />
      </ActionForm>
      {profile.photoVersion && <ActionForm action={profilePhotoAction} label="Remove photo" className="compact-action spaced"><input name="intent" type="hidden" value="remove" /></ActionForm>}
    </section>
    <section className="form-card"><h2>Password</h2><p>Request a password reset link at your account email address.</p><Link href="/forgot-password?next=%2Faccount" className="button ghost">Reset password</Link></section>
  </div>;
}
