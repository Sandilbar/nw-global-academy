import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { permissions, rolePermissions, roles, sessions, students, tutors, tutorAssignments, userRoles, users } from "@/db/schema";
import { isProd } from "@/lib/env";
import type { Permission } from "./permissions";

export const SESSION_COOKIE = isProd ? "__Host-nwg_session" : "nwg_session";

const STAFF_TTL_MS = Number(process.env.STAFF_SESSION_HOURS ?? 12) * 3600_000;
const STUDENT_TTL_MS = Number(process.env.STUDENT_SESSION_DAYS ?? 14) * 86400_000;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export type SessionUser = {
  id: string;
  kind: "staff" | "student";
  name: string;
  email: string | null;
  username: string | null;
  avatarUrl: string | null;
  mustChangePassword: boolean;
  sessionId: string;
  roles: string[];
  permissions: Set<Permission>;
};

export type StudentSession = SessionUser & {
  student: { id: string; studentCode: string; fullName: string; photoUrl: string | null; status: string };
};

/** Create a new session (call only from Server Actions / Route Handlers). Rotates any existing session. */
export async function createSession(userId: string, kind: "staff" | "student", meta: { ip?: string; userAgent?: string }) {
  const jar = await cookies();
  const old = jar.get(SESSION_COOKIE)?.value;
  if (old) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(old)));

  const token = randomBytes(32).toString("base64url");
  const ttl = kind === "staff" ? STAFF_TTL_MS : STUDENT_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);
  await db.insert(sessions).values({
    tokenHash: sha256(token),
    userId,
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Destroy the current session (logout). */
export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

/** Invalidate every session of a user (password reset, deactivation, role change). */
export async function destroyAllSessionsForUser(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

/** Resolve the current user from the session cookie. Memoised per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select({ s: sessions, u: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row || row.u.status !== "active") return null;

  // throttle lastSeen writes to once per 5 minutes
  if (Date.now() - row.s.lastSeenAt.getTime() > 5 * 60_000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.s.id));
  }

  let roleKeys: string[] = [];
  const perms = new Set<Permission>();
  if (row.u.kind === "staff") {
    const rp = await db
      .select({ role: roles.key, perm: permissions.key })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
      .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(eq(userRoles.userId, row.u.id));
    roleKeys = [...new Set(rp.map((r) => r.role))];
    for (const r of rp) if (r.perm) perms.add(r.perm as Permission);
  }

  return {
    id: row.u.id,
    kind: row.u.kind,
    name: row.u.name,
    email: row.u.email,
    username: row.u.username,
    avatarUrl: row.u.avatarUrl,
    mustChangePassword: row.u.mustChangePassword,
    sessionId: row.s.id,
    roles: roleKeys,
    permissions: perms,
  };
});

export function hasPermission(user: SessionUser | null, perm: Permission): boolean {
  return !!user && user.kind === "staff" && user.permissions.has(perm);
}

/* ---------------------------------------------------------------- guards ----
 * Use in EVERY admin/student Server Component page, Server Action and Route Handler.
 * Layout-level checks are NOT enough (actions can be invoked directly).
 * In Route Handlers use the `get*OrNull` variants and return 401/403 yourself.
 * ------------------------------------------------------------------------- */

/** Staff user with ALL of the given permissions, else redirect to /admin/login (or /admin/forbidden). */
export async function requireStaff(...perms: Permission[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || user.kind !== "staff") redirect("/admin/login");
  for (const p of perms) if (!user.permissions.has(p)) redirect("/admin/forbidden");
  return user;
}

/** For Server Actions that return results instead of redirecting. Throws AuthError. */
export async function assertStaff(...perms: Permission[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || user.kind !== "staff") throw new AuthError("Sesi berakhir. Silakan login kembali.");
  for (const p of perms) if (!user.permissions.has(p)) throw new AuthError("Anda tidak memiliki izin untuk tindakan ini.");
  return user;
}

export async function getStudentOrNull(): Promise<StudentSession | null> {
  const user = await getCurrentUser();
  if (!user || user.kind !== "student") return null;
  const [s] = await db
    .select({ id: students.id, studentCode: students.studentCode, fullName: students.fullName, photoUrl: students.photoUrl, status: students.status })
    .from(students)
    .where(eq(students.userId, user.id))
    .limit(1);
  if (!s || s.status === "archived" || s.status === "inactive") return null;
  return { ...user, student: s };
}

/** Logged-in, active student; else redirect to /student/login. */
export async function requireStudent(): Promise<StudentSession> {
  const s = await getStudentOrNull();
  if (!s) redirect("/student/login");
  return s;
}

/** For student Server Actions: throws AuthError instead of redirecting. */
export async function assertStudent(): Promise<StudentSession> {
  const s = await getStudentOrNull();
  if (!s) throw new AuthError("Sesi berakhir. Silakan login kembali.");
  return s;
}

export class AuthError extends Error {}

/* ------------------------------------------------------------ data scope ---- */

export type ClassScope = { all: true } | { all: false; tutorId: string | null; classIds: string[] };

/** Which classes a staff user may see. Users with `scope.all_classes` see everything;
 *  others (tutors) only the classes they are assigned to via tutor_assignments. */
export async function getClassScope(user: SessionUser): Promise<ClassScope> {
  if (user.permissions.has("scope.all_classes")) return { all: true };
  const [t] = await db.select({ id: tutors.id }).from(tutors).where(eq(tutors.userId, user.id)).limit(1);
  if (!t) return { all: false, tutorId: null, classIds: [] };
  const rows = await db.select({ classId: tutorAssignments.classId }).from(tutorAssignments).where(eq(tutorAssignments.tutorId, t.id));
  return { all: false, tutorId: t.id, classIds: rows.map((r) => r.classId) };
}

/** Housekeeping: delete expired sessions (called opportunistically on login). */
export async function purgeExpiredSessions() {
  await db.delete(sessions).where(sql`${sessions.expiresAt} < now()`);
}
