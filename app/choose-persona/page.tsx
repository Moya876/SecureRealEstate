import { safeReturnPath } from "@/lib/validation";
import Link from "next/link";
import { redirect } from "next/navigation";
import { personaAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Brand } from "@/components/brand";
import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import { requireSessionUser } from "@/lib/session";
import { dashboardFor, personaFor } from "@/lib/personas";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeReturnPath((await searchParams).next);
  const actor = await requireSessionUser("/choose-persona");
  if (personaFor(actor)) redirect(dashboardFor(actor));
  return <main className="form-page"><Brand /><div className="form-heading spaced"><h1>Choose your account type</h1><p>This account uses {actor.email}. Choose the workspace you need for this email address.</p></div>
    <ActionForm action={personaAction} label="Confirm account type" confirm="This choice is permanent for this account. Continue?">
      <input type="hidden" name="next" value={next} /><RequiredFieldsNote /><label className="stack-label"><span>Account type<RequiredMark /></span><select name="persona" required defaultValue=""><option value="" disabled>Choose Tenant or Landlord</option><option value="tenant">Tenant — submit my rental verification</option><option value="landlord">Landlord — manage properties and invite tenants</option></select></label>
      <p className="form-note">One account type per email. This choice cannot be changed in your profile. To use another account type, sign up with a different email address. Previous records are retained, but only your chosen workspace will be available.</p>
    </ActionForm><Link href="/">Home</Link>
  </main>;
}
