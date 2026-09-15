import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
loadEnvConfig(process.cwd());
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes("@")) throw new Error("Usage: npm run admin:grant -- reviewer@example.com");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const result = await pool.query("update auth_user set role = 'admin', updated_at = now() where email = $1 and email_verified = true returning id", [email]);
  if (!result.rowCount) throw new Error("No verified account matches this email. Register and verify the account first.");
  console.log("Reviewer access granted to the specified verified account.");
} finally { await pool.end(); }
