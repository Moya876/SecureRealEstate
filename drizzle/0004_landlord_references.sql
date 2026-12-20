ALTER TABLE "tenant_submissions" ADD COLUMN "landlord_references" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
UPDATE "tenant_submissions"
SET "landlord_references" = jsonb_build_array(jsonb_build_object(
  'name', "previous_landlord_name", 'phone', "previous_landlord_phone",
  'email', '', 'rentalAddress', '', 'startDate', '', 'endDate', ''
))
WHERE "previous_landlord_name" <> '' OR "previous_landlord_phone" <> '';
