ALTER TABLE "verification_requests" ALTER COLUMN "property_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "verification_requests" ALTER COLUMN "landlord_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "verification_requests" ADD COLUMN "result_share_token_hash" text;--> statement-breakpoint
ALTER TABLE "verification_requests" ADD COLUMN "result_share_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_result_share_token_hash_unique" UNIQUE("result_share_token_hash");