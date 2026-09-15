import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "./schema";
import { requiredEnv } from "@/lib/env";
const globals = globalThis as unknown as { rentalPool?: Pool };
let database: ReturnType<typeof createDatabase> | undefined;
function createDatabase() {
  const pool = globals.rentalPool ?? new Pool({ connectionString: requiredEnv("DATABASE_URL"), max: 5, connectionTimeoutMillis: 10000, idleTimeoutMillis: 5000 });
  if (!globals.rentalPool) {
    attachDatabasePool(pool);
    globals.rentalPool = pool;
  }
  return drizzle(pool, { schema });
}
export function getDb() { return database ??= createDatabase(); }
