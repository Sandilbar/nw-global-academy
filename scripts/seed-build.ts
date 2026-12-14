/**
 * Build-time seed for Netlify. Schema is applied by Netlify Database migrations
 * (netlify/database/migrations) right before publish, so on the very first deploy the
 * tables may not exist yet during the build — in that case skip; the next deploy seeds.
 * The seed itself is idempotent and never overwrites content edited in the CMS.
 */
import postgres from "postgres";

const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;
(async () => {
  if (!url) return console.log("seed-build: no database URL in this build — skipped.");
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const [{ ok }] = await sql`select to_regclass('public.roles') is not null as ok`;
  await sql.end();
  if (!ok) return console.log("seed-build: schema not migrated yet — skipped (runs on next deploy).");
  await import("./seed");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
