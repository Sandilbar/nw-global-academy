/**
 * DEV ONLY: mint a session cookie for testing with curl.
 *   npx tsx scripts/dev-session.ts admin@nwglobal.local        (staff by email)
 *   npx tsx scripts/dev-session.ts nwg-2026-0001               (student by username / student code)
 * Prints:  nwg_session=<token>   → use with: curl -b "nwg_session=<token>" http://localhost:3000/...
 * Refuses to run against a non-local database.
 */
import { createHash, randomBytes } from "node:crypto";
import { eq, or } from "drizzle-orm";
import { connect, schema } from "./lib/db";

const ident = (process.argv[2] || "").toLowerCase();
const url = process.env.DATABASE_URL || "";
if (process.env.NODE_ENV === "production" || !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  console.error("dev-session only works against a local database.");
  process.exit(1);
}
const { sql, db } = connect();
(async () => {
  const [u] = await db.select().from(schema.users).where(or(eq(schema.users.email, ident), eq(schema.users.username, ident))).limit(1);
  if (!u) throw new Error(`No user with email/username "${ident}"`);
  const token = randomBytes(32).toString("base64url");
  await db.insert(schema.sessions).values({
    tokenHash: createHash("sha256").update(token).digest("hex"),
    userId: u.id,
    expiresAt: new Date(Date.now() + 12 * 3600_000),
    userAgent: "dev-session",
  });
  console.log(`nwg_session=${token}`);
})()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
