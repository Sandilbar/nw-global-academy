"use server";
import { redirect } from "next/navigation";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accessTokens, classes, levels, programs, studentEnrollments, students, users } from "@/db/schema";
import { type ActionState, parseForm } from "@/lib/actions";
import { audit, logActivity, logTokenEvent } from "@/lib/audit";
import { hashActivationToken, normalizeActivationToken } from "@/lib/auth/activation-tokens";
import { DUMMY_HASH, hashPassword, passwordPolicyError, verifyPassword } from "@/lib/auth/password";
import { createSession, purgeExpiredSessions } from "@/lib/auth/session";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { clientIp, userAgent } from "@/lib/request";

/* ------------------------------------------------------------------ login */

const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(1, "ID Siswa atau email wajib diisi.").max(200),
  password: z.string().min(1, "Password wajib diisi.").max(200),
});

/** Student login with Student ID (= users.username, case-insensitive) or email. */
export async function studentLoginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(loginSchema, fd);
  if (parsed.error) return parsed.error;
  const { identifier, password } = parsed.data;
  const ip = await clientIp();

  const byIp = await rateLimit(`student-login:ip:${ip}`, 40, 15 * 60);
  const byId = await rateLimit(`student-login:id:${identifier}`, 8, 15 * 60);
  if (!byIp.ok || !byId.ok) {
    await audit(null, "auth.login_blocked", { entityType: "student", summary: identifier });
    const min = Math.ceil(Math.max(byIp.ok ? 0 : byIp.retryAfterSec, byId.ok ? 0 : byId.retryAfterSec) / 60);
    return { ok: false, message: `Terlalu banyak percobaan login. Coba lagi dalam ${min} menit.` };
  }

  const [row] = await db
    .select({ u: users, s: { id: students.id, status: students.status } })
    .from(users)
    .leftJoin(students, eq(students.userId, users.id))
    .where(and(eq(users.kind, "student"), or(eq(users.username, identifier), eq(users.email, identifier))))
    .limit(1);
  // always run scrypt (timing-safe even when the account does not exist)
  const ok = await verifyPassword(password, row?.u.passwordHash ?? DUMMY_HASH);
  const studentOk = !!row?.s && (row.s.status === "active" || row.s.status === "graduated");
  if (!row || !ok || row.u.status !== "active" || !studentOk) {
    await audit(null, "auth.login_failed", { entityType: "student", entityId: row?.u.id, summary: identifier });
    return { ok: false, message: "ID Siswa/email atau password salah." };
  }
  await resetRateLimit(`student-login:id:${identifier}`);
  await createSession(row.u.id, "student", { ip, userAgent: await userAgent() });
  await logActivity(row.s!.id, "login", { userId: row.u.id, description: "Masuk ke Student Portal" });
  void purgeExpiredSessions().catch(() => {});
  redirect(row.u.mustChangePassword ? "/student/profile?change=1" : "/student/dashboard");
}

/* ------------------------------------------------------------------ activation */

type TokenCheck =
  | { ok: true; token: typeof accessTokens.$inferSelect; student: typeof students.$inferSelect }
  | { ok: false; message: string };

const GENERIC_INVALID = "Token tidak valid. Periksa kembali token dari admin (huruf besar/kecil dan tanda hubung tidak berpengaruh).";

/** Validate a raw token; logs failures. Never trusts anything from the client except the token text. */
async function checkToken(raw: string): Promise<TokenCheck> {
  const norm = normalizeActivationToken(raw);
  if (!norm) {
    await logTokenEvent("activation_failed", { detail: "format tidak valid" });
    return { ok: false, message: GENERIC_INVALID };
  }
  const [token] = await db.select().from(accessTokens).where(eq(accessTokens.tokenHash, hashActivationToken(norm))).limit(1);
  if (!token) {
    await logTokenEvent("activation_failed", { detail: "token tidak ditemukan" });
    return { ok: false, message: GENERIC_INVALID };
  }
  const fail = async (detail: string, message: string, event: "activation_failed" | "expired" = "activation_failed") => {
    await logTokenEvent(event, { tokenId: token.id, studentId: token.studentId, detail });
    return { ok: false as const, message };
  };
  if (token.status === "revoked") return fail("token dicabut", "Token ini sudah tidak berlaku. Silakan hubungi admin untuk mendapatkan token baru.");
  if (token.status === "used") return fail("token sudah dipakai", "Token ini sudah pernah digunakan. Silakan masuk dengan ID Siswa dan password Anda.");
  if (token.expiresAt && token.expiresAt.getTime() <= Date.now()) {
    return fail("token kedaluwarsa", "Token sudah kedaluwarsa. Silakan hubungi admin untuk mendapatkan token baru.", "expired");
  }
  const [student] = await db.select().from(students).where(eq(students.id, token.studentId)).limit(1);
  if (!student) return fail("siswa tidak ditemukan", GENERIC_INVALID);
  if (student.userId) return fail("akun sudah aktif", "Akun siswa ini sudah aktif. Silakan masuk dengan ID Siswa dan password Anda.");
  if (student.archivedAt || student.status === "archived" || student.status === "inactive") {
    return fail(`status siswa ${student.status}`, "Token ini tidak dapat digunakan. Silakan hubungi admin.");
  }
  return { ok: true, token, student };
}

async function activationLimited(): Promise<ActionState | null> {
  const ip = await clientIp();
  const rl = await rateLimit("activate:ip:" + ip, 10, 900);
  if (!rl.ok) return { ok: false, message: `Terlalu banyak percobaan aktivasi. Coba lagi dalam ${Math.ceil(rl.retryAfterSec / 60)} menit.` };
  return null;
}

/** Step 1: verify the token, return ONLY name + program/level/class for confirmation. */
export async function checkActivationTokenAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const raw = String(fd.get("token") ?? "").slice(0, 100);
  if (!raw.trim()) return { ok: false, message: "Masukkan token aktivasi.", fieldErrors: { token: "Token wajib diisi." } };
  const limited = await activationLimited();
  if (limited) return limited;
  const r = await checkToken(raw);
  if (!r.ok) return { ok: false, message: r.message, fieldErrors: { token: r.message } };

  // program/level/class from the token, falling back to the student's active enrolment
  let { programId, levelId, classId } = r.token;
  if (!programId) {
    const [e] = await db
      .select({ programId: studentEnrollments.programId, levelId: studentEnrollments.levelId, classId: studentEnrollments.classId })
      .from(studentEnrollments)
      .where(and(eq(studentEnrollments.studentId, r.student.id), eq(studentEnrollments.status, "active")))
      .limit(1);
    if (e) ({ programId, levelId, classId } = e);
  }
  const [p] = programId ? await db.select({ name: programs.name }).from(programs).where(eq(programs.id, programId)).limit(1) : [];
  const [l] = levelId ? await db.select({ name: levels.name }).from(levels).where(eq(levels.id, levelId)).limit(1) : [];
  const [c] = classId ? await db.select({ name: classes.name }).from(classes).where(eq(classes.id, classId)).limit(1) : [];
  const norm = normalizeActivationToken(raw)!;
  return {
    ok: true,
    message: "Token valid. Silakan buat password.",
    data: {
      token: `NWG-${norm.slice(0, 4)}-${norm.slice(4, 8)}-${norm.slice(8, 12)}-${norm.slice(12)}`,
      name: r.student.fullName,
      program: p?.name ?? null,
      level: l?.name ?? null,
      className: c?.name ?? null,
      needsEmail: !r.student.email,
    },
  };
}

const activateSchema = z
  .object({
    token: z.string().min(1).max(100),
    password: z.string().min(1, "Password wajib diisi.").max(200),
    confirmPassword: z.string().min(1, "Ulangi password."),
    email: z.union([z.literal(""), z.string().trim().toLowerCase().email("Email tidak valid.").max(200)]).optional(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama." });

class ActivationAbort extends Error {}

/** Step 2: re-validate the token, then in ONE transaction mark it used, create the user and link the student. */
export async function activateAccountAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseForm(activateSchema, fd);
  if (parsed.error) return parsed.error;
  const { token: raw, password } = parsed.data;
  const policy = passwordPolicyError(password);
  if (policy) return { ok: false, message: policy, fieldErrors: { password: policy } };

  const limited = await activationLimited();
  if (limited) return limited;
  const r = await checkToken(raw);
  if (!r.ok) return { ok: false, message: r.message, data: { restart: true } };
  const { token, student } = r;

  // email: typed one (only offered when the student has none) or the student's own email if still free
  let email: string | null = null;
  const wanted = student.email ? student.email.trim().toLowerCase() : parsed.data.email || null;
  if (wanted) {
    const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, wanted)).limit(1);
    if (!taken) email = wanted;
    else if (!student.email) return { ok: false, message: "Email sudah digunakan akun lain.", fieldErrors: { email: "Email sudah digunakan akun lain." } };
  }
  const passwordHash = await hashPassword(password); // outside the transaction (slow)
  const username = student.studentCode.trim().toLowerCase();

  let userId: string;
  try {
    userId = await db.transaction(async (tx) => {
      const used = await tx
        .update(accessTokens)
        .set({ status: "used", usedAt: new Date() })
        .where(and(eq(accessTokens.id, token.id), eq(accessTokens.status, "active"), sql`(${accessTokens.expiresAt} is null or ${accessTokens.expiresAt} > now())`))
        .returning({ id: accessTokens.id });
      if (!used.length) throw new ActivationAbort("Token ini sudah digunakan atau tidak berlaku lagi.");
      const [clash] = await tx.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
      if (clash) throw new ActivationAbort("Akun dengan ID Siswa ini sudah ada. Silakan hubungi admin.");
      const [u] = await tx
        .insert(users)
        .values({ kind: "student", username, email, name: student.fullName, passwordHash, status: "active", mustChangePassword: false })
        .returning({ id: users.id });
      const linked = await tx
        .update(students)
        .set({ userId: u.id })
        .where(and(eq(students.id, student.id), sql`${students.userId} is null`, ne(students.status, "archived")))
        .returning({ id: students.id });
      if (!linked.length) throw new ActivationAbort("Akun siswa ini sudah aktif. Silakan masuk.");
      return u.id;
    });
  } catch (e) {
    if (e instanceof ActivationAbort) {
      await logTokenEvent("activation_failed", { tokenId: token.id, studentId: student.id, detail: e.message });
      return { ok: false, message: e.message, data: { restart: true } };
    }
    const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
    if (code === "23505") return { ok: false, message: "Email atau ID Siswa sudah digunakan akun lain. Silakan hubungi admin." };
    console.error(e);
    return { ok: false, message: "Terjadi kesalahan pada server. Silakan coba lagi." };
  }

  await logTokenEvent("activated", { tokenId: token.id, studentId: student.id, actorUserId: userId });
  await audit(null, "token.activate", { entityType: "access_token", entityId: token.id, summary: student.studentCode });
  await createSession(userId, "student", { ip: await clientIp(), userAgent: await userAgent() });
  await logActivity(student.id, "login", { userId, description: "Aktivasi akun" });
  redirect("/student/dashboard?welcome=1");
}
