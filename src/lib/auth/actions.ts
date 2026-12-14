"use server";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { type ActionState, parseForm, runAction } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { clientIp, userAgent } from "@/lib/request";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { DUMMY_HASH, hashPassword, passwordPolicyError, verifyPassword } from "./password";
import { assertStaff, createSession, destroySession, getCurrentUser, purgeExpiredSessions } from "./session";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email wajib diisi.").max(200),
  password: z.string().min(1, "Password wajib diisi.").max(200),
  next: z.string().optional(),
});

/** Staff (admin/tutor/editor) login. */
export async function adminLoginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(loginSchema, fd);
  if (parsed.error) return parsed.error;
  const { email, password, next } = parsed.data;
  const ip = await clientIp();

  const byIp = await rateLimit(`login:ip:${ip}`, 30, 15 * 60);
  const byAcct = await rateLimit(`login:staff:${email}`, 8, 15 * 60);
  if (!byIp.ok || !byAcct.ok) {
    await audit(null, "auth.login_blocked", { entityType: "user", summary: email });
    return { ok: false, message: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(Math.max(byIp.retryAfterSec, byAcct.retryAfterSec) / 60)} menit.` };
  }

  const [u] = await db.select().from(users).where(and(eq(users.email, email), eq(users.kind, "staff"))).limit(1);
  const ok = await verifyPassword(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok || u.status !== "active") {
    await audit(null, "auth.login_failed", { entityType: "user", entityId: u?.id, summary: email });
    return { ok: false, message: "Email atau password salah." };
  }
  await resetRateLimit(`login:staff:${email}`);
  await createSession(u.id, "staff", { ip, userAgent: await userAgent() });
  await audit({ id: u.id, name: u.name }, "auth.login", { entityType: "user", entityId: u.id });
  void purgeExpiredSessions().catch(() => {});
  const dest = next && next.startsWith("/admin/") && !next.startsWith("//") ? next : "/admin/dashboard";
  redirect(u.mustChangePassword ? "/admin/account?change=1" : dest);
}

/** Logout for both staff and students. */
export async function logoutAction(): Promise<void> {
  const u = await getCurrentUser();
  await destroySession();
  if (u) await audit(u, "auth.logout", { entityType: "user", entityId: u.id });
  redirect(u?.kind === "student" ? "/student/login" : "/admin/login");
}

const changeSchema = z
  .object({
    currentPassword: z.string().min(1, "Wajib diisi."),
    newPassword: z.string().min(1, "Wajib diisi."),
    confirmPassword: z.string().min(1, "Wajib diisi."),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama." });

/** Change own password (staff). Other sessions of this user are revoked. */
export async function changeOwnPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff();
    const parsed = parseForm(changeSchema, fd);
    if (parsed.error) return parsed.error;
    const policy = passwordPolicyError(parsed.data.newPassword);
    if (policy) return { ok: false, fieldErrors: { newPassword: policy }, message: policy };
    const [u] = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
    if (!(await verifyPassword(parsed.data.currentPassword, u.passwordHash))) {
      return { ok: false, fieldErrors: { currentPassword: "Password saat ini salah." }, message: "Password saat ini salah." };
    }
    await db.update(users).set({ passwordHash: await hashPassword(parsed.data.newPassword), mustChangePassword: false }).where(eq(users.id, me.id));
    await db.delete(sessions).where(and(eq(sessions.userId, me.id), ne(sessions.id, me.sessionId)));
    await audit(me, "auth.password_change", { entityType: "user", entityId: me.id });
    return { ok: true, message: "Password berhasil diubah." };
  });
}
