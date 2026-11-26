import "server-only";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

type G = typeof globalThis & { __amDb?: Promise<Db> };
const g = globalThis as G;

/**
 * Production / preview: Postgres via DATABASE_URL (Neon from the Vercel Marketplace).
 * Local development with no DATABASE_URL: an embedded Postgres (PGlite) stored in ./.data,
 * migrated and seeded automatically so the app runs with zero setup.
 */
async function create(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-serverless");
    return drizzle({ client: new Pool({ connectionString: url }), schema }) as unknown as Db;
  }

  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Connect a Postgres database (Neon) to this project.");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const { mkdir } = await import("node:fs/promises");
  const dataDir = path.join(process.cwd(), ".data");
  await mkdir(dataDir, { recursive: true });
  const client = new PGlite(path.join(dataDir, "pglite"));
  const local = drizzle({ client, schema });
  await migrate(local, { migrationsFolder: MIGRATIONS });
  const { seed } = await import("./seed");
  await seed(local as unknown as Db);
  return local as unknown as Db;
}

export function db(): Promise<Db> {
  if (!g.__amDb) {
    g.__amDb = create().catch((e) => {
      g.__amDb = undefined;
      throw e;
    });
  }
  return g.__amDb;
}

export { schema };
