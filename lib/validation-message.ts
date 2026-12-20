import type { ZodError } from "zod";

const labels: Record<string, string> = {
  name: "Name", address: "Address", unit: "Unit or apartment", monthlyRent: "Monthly rent",
  propertyId: "Property", propertyName: "Property name", propertyAddress: "Property address",
  tenantName: "Tenant name", tenantEmail: "Tenant email", expiryDays: "Invitation expiry",
  legalName: "Legal name", phone: "Phone", currentAddress: "Current address", employmentStatus: "Employment status",
  employerName: "Employer or business name", employerEmail: "Employer reference email",
  landlordReferences: "Previous-landlord references", email: "Email", rentalAddress: "Rental address",
  startDate: "Tenancy start", endDate: "Tenancy end", consent: "Consent", persona: "Account type",
  filename: "File name", mimeType: "File type", size: "File size", kind: "Document type",
  outcome: "Review outcome", internalNotes: "Internal review notes", tenantMessage: "Message to tenant",
  additionalPhone: "Additional phone number",
};
export function validationMessage(error: ZodError) {
  const issue = error.issues[0];
  if (!issue) return "Check the form fields.";
  const field = String(issue.path[0] || "");
  const reference = field === "landlordReferences" && typeof issue.path[1] === "number";
  const label = reference
    ? `Previous-landlord reference ${Number(issue.path[1]) + 1}${labels[String(issue.path[2])] ? `, ${labels[String(issue.path[2])].toLowerCase()}` : ""}`
    : labels[field];
  // Only known schema labels are displayed, never submitted values or unknown path names.
  if (!label) return issue.path.length === 0 && issue.code === "custom" ? issue.message : "Check the form fields and try again.";
  let message = issue.message;
  if (issue.code === "invalid_type") message = "Enter a valid value.";
  if (issue.code === "invalid_format") message = issue.format === "email" ? "Enter a valid email address." : "Choose a valid value.";
  if (issue.code === "invalid_value") message = field === "consent" ? "Confirm your consent to continue." : "Choose one of the available options.";
  if (issue.code === "too_small") message = field === "size" ? "Choose a file that is not empty."
    : issue.origin === "string" ? `Enter at least ${issue.minimum} characters.` : `Enter ${issue.minimum} or more.`;
  if (issue.code === "too_big") message = field === "size" ? `Choose a file no larger than ${Number(issue.maximum) / (1024 * 1024)} MB.`
    : issue.origin === "string" ? `Use no more than ${issue.maximum} characters.`
      : issue.origin === "array" ? `Add no more than ${issue.maximum} entries.` : `Enter ${issue.maximum} or less.`;
  return `${label}: ${message}`;
}
