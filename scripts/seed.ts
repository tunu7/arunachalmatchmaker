// Seeds reference data into the database at DATABASE_URL (Neon). Local dev seeds itself automatically.
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "../src/db/schema";
import { seed } from "../src/db/seed";
import type { Db } from "../src/db/index";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await seed(drizzle({ client: pool, schema }) as unknown as Db);
  await pool.end();
  console.log("Seed complete");
}
main().catch((e) => { console.error(e); process.exit(1); });
