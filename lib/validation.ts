import { z } from "zod";
export const propertyInput = z.object({ name: z.string().trim().min(2).max(120), address: z.string().trim().min(5).max(300), unit: z.string().trim().max(60).default(""), monthlyRent: z.coerce.number().int().min(1).max(100000000) });
export const invitationInput = z.object({ propertyId: z.string().uuid(), tenantName: z.string().trim().min(2).max(120), tenantEmail: z.email().trim().toLowerCase().max(254), monthlyRent: z.coerce.number().int().min(1).max(100000000), expiryDays: z.coerce.number().int().min(1).max(14) });
export const tenantStartInput = z.object({ tenantName: z.string().trim().min(2).max(120), propertyName: z.string().trim().min(2).max(120), propertyAddress: z.string().trim().min(5).max(300), monthlyRent: z.coerce.number().int().min(1).max(100000000), consent: z.literal(true) });
const referencePhone = z.string().trim().max(40).refine((value) => !value || (/^[+()\d\s.\-]+$/.test(value) && value.replace(/\D/g, "").length >= 7), "Enter a valid reference phone number.").default("");
const referenceDate = z.string().refine((value) => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value), "Enter a valid tenancy date.").default("");
export const landlordReferenceInput = z.object({
  name: z.string().trim().min(2, "Enter the previous landlord’s name.").max(150),
  phone: referencePhone,
  email: z.string().trim().toLowerCase().max(254).refine((value) => !value || z.email().safeParse(value).success, "Enter a valid reference email.").default(""),
  rentalAddress: z.string().trim().max(300).default(""),
  startDate: referenceDate, endDate: referenceDate,
}).refine((value) => value.phone || value.email, { message: "Add a phone number or email for each reference.", path: ["phone"] })
  .refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, { message: "The tenancy end date must be on or after its start date.", path: ["endDate"] });
export type LandlordReference = z.infer<typeof landlordReferenceInput>;
export const submissionInput = z.preprocess((input) => {
  if (!input || typeof input !== "object") return input;
  const value = input as Record<string, unknown>;
  // Accept existing callers while all new forms use the reference collection.
  if (value.landlordReferences !== undefined) return value;
  return { ...value, landlordReferences: value.previousLandlordName || value.previousLandlordPhone ? [{ name: value.previousLandlordName, phone: value.previousLandlordPhone }] : [] };
}, z.object({ legalName: z.string().trim().min(2).max(150), phone: z.string().trim().min(7).max(40), currentAddress: z.string().trim().min(5).max(300), employmentStatus: z.enum(["employed", "self_employed", "other"]), employerName: z.string().trim().min(2).max(150), employerEmail: z.email().trim().toLowerCase().max(254), landlordReferences: z.array(landlordReferenceInput).max(3, "Add no more than three previous-landlord references.").default([]) }));
export function submissionFormInput(data: FormData) {
  const fields = ["name", "phone", "email", "rentalAddress", "startDate", "endDate"] as const;
  const landlordReferences = Array.from({ length: 3 }, (_, index) => Object.fromEntries(fields.map((field) => [field, String(data.get(`reference.${index}.${field}`) || "").trim()]))).filter((reference) => Object.values(reference).some(Boolean));
  return { ...Object.fromEntries(data), landlordReferences };
}
export const documentKinds = ["identity", "employment", "bank_statement"] as const;
export const maxFileSize = 10 * 1024 * 1024;
export const uploadInput = z.object({ kind: z.enum(documentKinds), filename: z.string().trim().min(1).max(200).refine((s) => !/[\x00-\x1f/\\]/.test(s), "Invalid file name"), mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]), size: z.number().int().min(1).max(maxFileSize) });
export const reviewInput = z.object({ outcome: z.enum(["meets_requirement", "does_not_meet", "unable_to_verify", "needs_information"]), internalNotes: z.string().trim().min(5).max(5000), tenantMessage: z.string().trim().max(1000).default("") }).refine((v) => v.outcome !== "needs_information" || v.tenantMessage.length >= 5, { message: "Explain what information the tenant needs to provide." });
const profilePhone = z.string().trim().max(40).refine((value) => value === "" || (/^[+()\d\s.\-]+$/.test(value) && value.replace(/\D/g, "").length >= 7), "Enter a valid phone number, or leave it blank.").default("");
export const profileInput = z.object({
  phone: profilePhone, additionalPhone: profilePhone,
  address: z.string().trim().max(300).refine((value) => value === "" || value.length >= 5, "Enter an address of at least five characters, or leave it blank.").default(""),
});
export const maxProfilePhotoSize = 2 * 1024 * 1024;
export const profilePhotoInput = z.object({
  mimeType: z.enum(["image/jpeg", "image/png"], { error: "Choose a JPG or PNG photo." }),
  size: z.number().int().min(1, "Choose a photo first.").max(maxProfilePhotoSize, "Choose a photo no larger than 2 MB."),
});
export function safeReturnPath(value: unknown) { return typeof value === "string" && /^\/(dashboard|tenant|invite|account|notifications|choose-persona)(\/|\?|$)/.test(value) && !/[\\\x00-\x1f]/.test(value) ? value : "/dashboard"; }
