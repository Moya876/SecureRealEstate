import { brandName } from "@/lib/brand";
import "server-only";
import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { appUrl, requiredEnv } from "./env";
import { sendEmail } from "./email";

function createAuth() {
  const secret = requiredEnv("BETTER_AUTH_SECRET");
  if (secret.length < 32) throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
  return betterAuth({
    appName: brandName, baseURL: appUrl(), secret,
    database: drizzleAdapter(getDb(), { provider: "pg", schema, transaction: true }),
    emailAndPassword: {
      enabled: true, requireEmailVerification: true, minPasswordLength: 12, revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => { await sendEmail({ to: user.email, subject: `Reset your ${brandName} password`, text: `Reset your password using this link:\n${url}\n\nIf you did not request this, ignore this email.` }); },
    },
    emailVerification: { sendOnSignUp: true, sendOnSignIn: true, expiresIn: 3600,
      sendVerificationEmail: async ({ user, url }) => { await sendEmail({ to: user.email, subject: `Verify your ${brandName} email`, text: `Confirm your email address to use ${brandName}:\n${url}` }); },
    },
    user: { additionalFields: { role: { type: "string", defaultValue: "member", input: false } } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, cookieCache: { enabled: false } },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 60 },
    trustedOrigins: [appUrl()],
  });
}
let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() { return instance ??= createAuth(); }
