import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { databaseUrl } from "@/lib/env";

type DB = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __nwgDb?: DB; __nwgSql?: postgres.Sql };

function create(): DB {
  const sql = postgres(databaseUrl(), {
    max: Number(process.env.DB_POOL_MAX ?? (process.env.NODE_ENV === "production" ? 3 : 10)),
    idle_timeout: 20,
    // transaction-mode poolers (Neon/Supabase/Netlify DB pooled URLs) do not support prepared statements
    prepare: process.env.DB_PREPARE === "true",
    onnotice: () => {},
  });
  globalForDb.__nwgSql = sql;
  return drizzle(sql, { schema, casing: undefined });
}

/** Lazily-created singleton (survives Next.js dev hot reloads). */
export const db: DB = new Proxy({} as DB, {
  get(_t, prop) {
    if (!globalForDb.__nwgDb) globalForDb.__nwgDb = create();
    const v = (globalForDb.__nwgDb as unknown as Record<string | symbol, unknown>)[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(globalForDb.__nwgDb) : v;
  },
});

export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
