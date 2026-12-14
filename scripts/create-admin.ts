/**
 * Create (or promote) a Super Admin. Password is NEVER hard-coded:
 *   npm run admin:create -- --email you@example.com --name "Your Name"
 * Password source (first match): ADMIN_PASSWORD env  → otherwise a strong random password is generated and printed ONCE.
 * The account is flagged "must change password" when the password was generated.
 */
import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";
import { and, eq } from "drizzle-orm";
import { connect, schema } from "./lib/db";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, keylen: number, opts: object) => Promise<Buffer>;
async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw.normalize("NFKC"), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$32768$8$1$${salt.toString("base64")}$${key.toString("base64")}`;
}

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

export async function createSuperAdmin(email: string, name: string, password?: string) {
  const { sql, db } = connect();
  try {
    const generated = !password;
    const pw = password || randomBytes(12).toString("base64url") + "9a";
    if (pw.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
    const [role] = await db.select().from(schema.roles).where(eq(schema.roles.key, "super_admin"));
    if (!role) throw new Error("Roles not seeded yet. Run `npm run db:seed` first.");
    const lower = email.trim().toLowerCase();
    let [user] = await db.select().from(schema.users).where(and(eq(schema.users.email, lower), eq(schema.users.kind, "staff")));
    if (!user) {
      [user] = await db
        .insert(schema.users)
        .values({ kind: "staff", email: lower, name, passwordHash: await hashPassword(pw), mustChangePassword: generated })
        .returning();
      console.log(`✔ Super Admin created: ${lower}`);
      if (generated) console.log(`  Temporary password (shown once): ${pw}\n  You will be asked to change it after the first login.`);
    } else {
      console.log(`ℹ User ${lower} already exists — ensuring Super Admin role (password unchanged).`);
    }
    await db.insert(schema.userRoles).values({ userId: user.id, roleId: role.id }).onConflictDoNothing();
    await db.insert(schema.auditLogs).values({ action: "user.bootstrap_super_admin", entityType: "user", entityId: user.id, summary: lower });
  } finally {
    await sql.end();
  }
}

if (process.argv[1]?.includes("create-admin")) {
  const email = arg("email") || process.env.ADMIN_EMAIL;
  const name = arg("name") || process.env.ADMIN_NAME || "Super Admin";
  if (!email) {
    console.error("Usage: npm run admin:create -- --email you@example.com --name \"Your Name\"");
    process.exit(1);
  }
  createSuperAdmin(email, name, process.env.ADMIN_PASSWORD).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
