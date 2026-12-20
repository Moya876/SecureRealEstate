export const money = (amount: number) => `JMD $${amount.toLocaleString("en-JM")} / month`;
export const date = (value: Date | string | null) => value ? new Date(value).toLocaleDateString("en-JM", { dateStyle: "medium", timeZone: "America/Jamaica" }) : "Not available";
export function dateTime(value: Date | string | null) {
  if (!value) return "Not available";
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return "Not available";
  return `${parsed.toLocaleString("en-JM", { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: "America/Jamaica" })} (Jamaica time)`;
}
export const statusLabels: Record<string, string> = { awaiting_tenant: "Awaiting tenant", in_progress: "Tenant completing", under_review: "Under review", needs_information: "More information required", complete: "Complete", cancelled: "Cancelled", withdrawn: "Withdrawn" };
export const resultLabels: Record<string, string> = { meets_requirement: "Meets the affordability requirement for this property.", does_not_meet: "Does not meet the affordability requirement for this property.", unable_to_verify: "Unable to verify." };
export const documentLabels = { identity: "Government-issued ID", employment: "Employment or job letter", bank_statement: "Recent bank statement" };
