import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../../src/db/schema";

export function connect() {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example).");
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  return { sql, db: drizzle(sql, { schema }) };
}
export { schema };
