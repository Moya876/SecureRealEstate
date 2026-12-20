# SecureRealEstate

Secure Home Rental application.

**Help & Support** (`/help`) is available to all account personas and public visitors. It includes an email contact button, issue-reporting guidance and the existing persona-specific guides. `SUPPORT_EMAIL` optionally overrides the default public address, `info@securerealestate.com`. Contact links open the visitor's email app with a support subject; no email is automatically sent and no support tickets or attachments are stored. Visitors are instructed not to email private documents, passwords or verification links.

Each email has one fixed account persona. New accounts choose Tenant or Landlord at signup; Admin/Reviewer access is assigned privately through the existing admin process. Existing members without a persona must select one once before using any workspace. Existing records are retained, including records from mixed-persona test accounts, but only the selected workspace is accessible. Use separate email addresses (or distinct email aliases) for different test personas. Account type cannot be changed through the profile API.

Tenant navigation contains submissions, start verification and shared results. Landlord navigation contains overview, properties, requests and invitations. Admin navigation contains the review queue. Notifications, Account, Help and Home are shared, with persona-specific notifications and help content. Page guards and service authorization enforce the same separation for direct URLs and API requests. Admins remain unable to review cases where they were a tenant or landlord. Apply `0005_account_personas` to an isolated test database before releasing this update; production release/migration is separate.

Tenant applications support up to three optional previous-landlord references, with a name and phone or email, plus optional rental address and tenancy dates. Tenants can add, edit or remove them while an application is editable, or submit without references. Reference details are visible only to the tenant and authorized reviewers; they are excluded from landlord results, public sharing and notification text. No reference emails or automatic checks are sent. Apply `0004_landlord_references` before releasing this update; it preserves existing names and phone numbers in the new collection and retains the original columns for compatibility.

Next.js application for private rental verification in Jamaica. Landlords manage multiple rental units and send property-specific invitations. Tenants consent, save their details, and upload evidence. Authorized reviewers publish a limited result that landlords can view.

Tenants can also register without an invitation and choose **Start free verification** in their tenant workspace. Independent verification is free during testing, with no payment integration. The tenant supplies a property description, address, and proposed monthly rent, gives consent, and follows the same evidence and review workflow. These requests have no landlord or portfolio property owner; reviewers and shared results explicitly identify the property details as tenant-supplied. Independent final-result notifications go to the tenant.

After a completed review, a tenant may explicitly opt in to a seven-day sharing link for a landlord outside the platform. Recipients do not need an account. The link shows only the tenant name, property/address, proposed rent, final outcome, and publication date. Private documents, exact income, bank details, contacts, and internal notes are excluded. Tokens are random and stored only as hashes. Creating another link invalidates the old link; tenants can also revoke sharing. Shared pages are dynamic, excluded from indexing, and use a no-referrer policy.

The tenant workspace has All, Active, Completed and Closed submission views. **Shared results** (`/tenant/shared`) lists the signed-in tenant's active and expired sharing links, with access to the existing per-application controls. Revoked links are excluded. This list never exposes link tokens or hashes; create a replacement link from the application if the original URL is no longer available. Help is accessible from workspace navigation.

**Account** (`/account`) provides private contact settings (phone, additional phone and address), an optional JPG/PNG profile photo up to 2 MB, and access to the existing password-reset flow. Contact edits do not change saved tenant applications. Account name and email are read-only. Photos are stored in private R2 under `profiles/`, are served only to the owning verified account through `/api/account/photo` with no-store caching, and are excluded from shared results. Photo replacement/removal attempts to delete the previous object; failed cleanup may leave an inaccessible object for operational cleanup. Camera capture, business-profile changes and detailed employee records are not included.

Apply the account-profile migration to an isolated development/test database before testing `/account`, then apply it to the intended deployment database as part of release preparation. This change does not run migrations against a live database automatically.

**Notifications** (`/notifications`) lists relevant application events with All/Unread filters, pagination, per-user read/unread controls and an unread badge in workspace navigation. Existing events are included, so no backfill or duplicate notification delivery is needed. Active invitations are visible to the verified recipient by email match and must still be accepted using the latest emailed link. Tenants and landlords see their own submission/review/result and cancellation/withdrawal updates; reviewers see submissions only while they can access the case. Source documents, contact details, audit metadata and private reviewer notes are excluded. Updates appear on page load or Refresh; this is an in-app view and does not add or change email/SMS delivery.

Apply `0003_notification_reads` to the intended development/test database before using the updated workspaces. Only read-state markers are added; existing application events and verification records are preserved. Production migration/deployment remains a separate release step.

Apply the new migration (`npm run db:migrate`) to the intended development/test database before using independent verification or sharing. No live database migration or deployment is performed by the build or tests.

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS
- Neon PostgreSQL with Drizzle ORM and versioned SQL migrations
- Better Auth (self-hosted in Next.js; sessions and accounts stored in Neon)
- Resend for account verification, password resets, tenant invitations and review notifications
- Private Cloudflare R2 bucket, accessed through the AWS S3 SDK
- Node.js 24, npm lockfile, Vercel-compatible runtime

The previous one-page demo is preserved in `archive/prototype.tsx` as a visual reference, outside the application routes.

## Start locally

```sh
npm ci
cp .env.example .env.local
# Populate .env.local with this project's credentials.
openssl rand -base64 32
# Use the generated value for BETTER_AUTH_SECRET.
npm run check:env
npm run db:migrate
npm run dev
```

The build and local integration tests run without external credentials. Real sign-in, persistent application use, emails and R2 uploads require the configuration below. Without auth configuration the UI shows an availability page and protected routes do not open.

## Service configuration

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon pooled PostgreSQL connection, with TLS |
| `DATABASE_URL_UNPOOLED` | Neon direct connection used only for migrations and Drizzle Studio |
| `BETTER_AUTH_URL` | Exact app origin: `http://localhost:3000` locally; HTTPS on Vercel |
| `BETTER_AUTH_SECRET` | At least 32 cryptographically random characters |
| `RESEND_API_KEY` | Resend key permitted to send from your verified domain |
| `RESEND_FROM_EMAIL` | Sender, e.g. `SecureHomeRental <hello@your-domain>` |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 S3 API access key |
| `R2_SECRET_ACCESS_KEY` | R2 S3 API secret |
| `R2_BUCKET_NAME` | Private bucket for this application's documents |

No secrets belong in `NEXT_PUBLIC_*`, Git, screenshots, or the browser bundle. `check:env` reports presence only. No cloud resources or credentials are provisioned by installation or build.

### Neon and schema

Create/select a project database and use an isolated development branch first. Set pooled and unpooled URLs. `npm run db:migrate` uses the direct URL and refuses a hostname containing `-pooler`.

`db/schema.ts` contains 13 tables: the five Better Auth/rate-limit tables plus account profiles, properties, verification requests, tenant submissions, documents, reviews, audit events and notification read markers. Application writes use transactions; row locks serialize case transitions, upload finalization and profile-photo replacement.

After schema changes, run `npm run db:generate`, review the SQL under `drizzle/`, and apply it to the intended branch with `npm run db:migrate`. Test migrations on a development branch before production. Do not point test fixtures at a live database.

### Resend

Verify your sending domain and set its sender address. The app emails account-verification and reset links through Better Auth. Invitations are saved before sending; failed sends remain visible with a retry button. Resending creates a new token and invalidates the old link.

An accepted Resend API response is recorded as `sent`; it means the provider accepted the message, not proof of inbox delivery. Delivery/bounce webhook processing is not included. Review notifications use idempotency keys and can be retried by a reviewer if they fail. Review results remain saved if notification fails.

### R2

Create a private bucket and an R2 API token scoped to that bucket with Object Read & Write permissions. Keep public access and the `r2.dev` URL disabled.

Apply `config/r2-cors.example.json` in the bucket's CORS settings after replacing `https://YOUR-APP-DOMAIN` with the exact deployed origin. Add only the local/preview origins you use. The app uses five-minute signed PUTs for uploads and one-minute signed GETs for reviewer downloads.

Create a lifecycle rule deleting objects with the `staging/` prefix after one day. Only temporary uploads use that prefix. The server checks file size, MIME type and signature, then copies the upload to a separate `documents/` key using an ETag condition. Upload URLs never address finalized evidence. Download responses force attachment delivery and preserve the original filename.

Reviewers can select and preview PDF, JPG and PNG evidence inside a submitted case. Preview bytes stream through a session-authorized application endpoint; no public bucket or browser CORS permission is needed for previews. Each preview and download authorization is audited. Preview failures show a retry control and the original download remains available. Pending/superseded uploads, withdrawn/cancelled applications, unverified accounts, and tenant/landlord parties cannot use the reviewer preview endpoint.

Superseded documents remain in private storage. Automated final-document retention/deletion and malware scanning are not implemented; agree the retention period and operational process before collecting real tenant documents. Header/signature validation is not malware scanning.

## Accounts and access

Create an account at `/sign-up`, verify the email, then sign in. Accounts can manage properties and receive invitations. A tenant must accept using the same verified email address as the invitation. Consent is required before details or uploads can be saved. The invitation token is random, stored only as a hash, expires, and is consumed when accepted.

Reviewer access is never granted by email-domain matching or a client input. After a reviewer has registered and verified:

```sh
npm run admin:grant -- reviewer@your-domain
```

This explicitly elevates an existing verified account. Use a dedicated reviewer account: the app prevents reviewers from accessing or deciding cases where they are the landlord or tenant. Each API route/server action checks the session and case ownership; hiding controls is not the access control.

Landlord data uses an explicit projection that excludes private submissions, document keys, consent details and internal notes. Published results contain only the outcome, property/rent snapshot and publication date. Editing a property does not rewrite prior requests. Final results are immutable in this version.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public landing page |
| `/sign-up`, `/sign-in` | Better Auth account access |
| `/forgot-password`, `/reset-password` | Password recovery |
| `/dashboard` | Landlord overview |
| `/dashboard/properties` | Property portfolio, creation and editing |
| `/dashboard/requests` | Property/status filters, invitations and results |
| `/invite/[token]` | Verified recipient and consent gate |
| `/tenant` | Tenant's accepted applications |
| `/tenant/new` | Free tenant-initiated verification and consent, without an invitation |
| `/tenant/[id]` | Details, references, uploads, submission and withdrawal |
| `/results/[token]` | Optional, expiring tenant-shared final result; no recipient account required |
| `/dashboard/admin` | Reviewer work queue |
| `/dashboard/admin/[id]` | Private evidence, decision and audit activity |
| `/api/auth/[...all]` | Better Auth handlers |
| `/api/requests/[id]/documents` | Authorized upload initialization |
| `/api/documents/[id]/complete` | Validate and finalize uploaded evidence |
| `/api/documents/[id]/preview` | Session-authorized private reviewer preview |
| `/api/documents/[id]/download` | Reviewer-only download authorization |

## Verification

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

The integration suite applies the actual SQL migration to an in-memory PostgreSQL engine (PGlite), exercises Better Auth registration/verification/session creation, and tests property ownership, consent, invitation expiry, upload gates, review transitions and the landlord privacy boundary. Storage tests separately exercise upload expiry, metadata/signature checks, conditional copying and private download settings. Email and object-storage providers are mocked in these local tests. Live Neon, R2 CORS/upload/download, sender delivery and deployed-cookie checks still require the project credentials.

If a restricted local environment blocks Turbopack's compiler port binding, `npm run build -- --webpack` uses the supported alternative compiler. The normal build command remains unchanged.

The package override for `@esbuild-kit/core-utils` updates Drizzle Kit's legacy loader to a patched esbuild version. Migration generation is checked with that override; do not use `npm audit fix --force` to downgrade Drizzle Kit.

## Deployment

Configure the environment variables for the intended Vercel project and set `BETTER_AUTH_URL` to its exact HTTPS origin. Apply migrations explicitly to the intended Neon branch; `next build` never migrates a database. Configure the matching R2 CORS origin, verify the Resend domain and grant reviewer access after creating the account. Then deploy and exercise the three roles using synthetic documents before onboarding users.

The Next.js app is deployed at [Secure Home Rental](https://secure-home-rental-prototype.vercel.app). The production database migrations have been applied. Browser uploads still need the production origin in the private bucket CORS rules. Provision a verified reviewer account before testing the upload and review flow end to end.

Use **Theme** to preview preset palettes or a custom color. The browser saves the selection locally.

## Provider references

- [Better Auth Next.js integration](https://better-auth.com/docs/integrations/next)
- [Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle)
- [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
- [Resend Node SDK](https://resend.com/docs/send-with-nodejs)
- [Cloudflare R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [Cloudflare R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)
