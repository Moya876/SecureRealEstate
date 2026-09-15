import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
loadEnvConfig(process.cwd());
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url || new URL(url).hostname.includes("-pooler")) throw new Error("Set DATABASE_URL_UNPOOLED to a direct database connection before running migrations.");
const pool = new Pool({ connectionString: url, max: 1 });
try { await migrate(drizzle(pool), { migrationsFolder: "./drizzle" }); console.log("Database migrations applied."); } finally { await pool.end(); }
