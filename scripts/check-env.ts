import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
const keys = ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "RESEND_API_KEY", "RESEND_FROM_EMAIL", "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"];
let ready = true;
for (const key of keys) { const exists = Boolean(process.env[key]?.trim()); console.log(`${exists ? "SET" : "MISSING"} ${key}`); ready &&= exists; }
if (process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_SECRET.length < 32) { console.log("INVALID BETTER_AUTH_SECRET: use at least 32 random characters."); ready = false; }
process.exitCode = ready ? 0 : 1;
