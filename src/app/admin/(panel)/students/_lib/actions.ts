"use server";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accessTokens, classes, guardians, levels, studentEnrollments, students, users } from "@/db/schema";
import { type ActionState, parseForm, zBool, zDate, zEmail, zOptional, zOptUuid, zRequired, zUuid } from "@/lib/actions";
import { assertStaff, destroyAllSessionsForUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { audit, logTokenEvent } from "@/lib/audit";
import { ActionError, act, endOfDayWita, isUuid, zPhone } from "./helpers";
import { nextStudentCode } from "./student-code";
import { reserveSeat, syncStudentClasses } from "../../classes/_lib/roster";
import { issueTokens, usableTokenWhere, type TokenTarget } from "../../tokens/_lib/tokens";

const profile = {
  fullName: zRequired(120, "Nama lengkap wajib diisi."),
  nickname: zOptional(60),
  email: zEmail(),
  phone: zPhone(),
  birthDate: zDate(),
  school: zOptional(160),
  notes: zOptional(3000),
  enrollmentDate: zDate(),
  allowPhoneEdit: zBool(),
};
const createSchema = z.object({
  ...profile,
  programId: zOptUuid(),
  levelId: zOptUuid(),
  classId: zOptUuid(),
  guardianName: zOptional(120),
  guardianRelationship: zOptional(40),
  guardianPhone: zPhone(),
  generateToken: zBool(),
});

async function checkLevel(programId: string, levelId: string | null | undefined) {
  if (!levelId) return;
  const [l] = await db.select({ p: levels.programId }).from(levels).where(eq(levels.id, levelId)).limit(1);
  if (!l || l.p !== programId) throw new ActionError("Level tidak sesuai dengan program.");
}
async function checkClass(programId: string, classId: string | null | undefined) {
  if (!classId) return;
  const [c] = await db.select({ p: classes.programId }).from(classes).where(eq(classes.id, classId)).limit(1);
  if (!c || c.p !== programId) throw new ActionError("Kelas tidak sesuai dengan program.");
}

export async function createStudentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    const parsed = parseForm(createSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    if ((v.levelId || v.classId) && !v.programId) throw new ActionError("Pilih program terlebih dahulu.");
    if (v.programId) { await checkLevel(v.programId, v.levelId); await checkClass(v.programId, v.classId); }
    const st = await db.transaction(async (tx) => {
      const code = await nextStudentCode(tx);
      const [s] = await tx.insert(students).values({ studentCode: code, fullName: v.fullName, nickname: v.nickname, email: v.email, phone: v.phone, birthDate: v.birthDate, school: v.school, notes: v.notes, enrollmentDate: v.enrollmentDate, allowPhoneEdit: v.allowPhoneEdit }).returning();
      if (v.programId) {
        if (v.classId) await reserveSeat(tx, v.classId, s.id);
        await tx.insert(studentEnrollments).values({ studentId: s.id, programId: v.programId, levelId: v.levelId, classId: v.classId, startDate: v.enrollmentDate });
        await syncStudentClasses(tx, s.id);
      }
      if (v.guardianName) await tx.insert(guardians).values({ studentId: s.id, name: v.guardianName, relationship: v.guardianRelationship, phone: v.guardianPhone });
      return s;
    });
    await audit(me, "student.create", { entityType: "student", entityId: st.id, summary: `${st.fullName} (${st.studentCode})` });
    let tokens: unknown[] = [];
    if (v.generateToken && v.programId) tokens = await issueTokens(me, [{ studentId: st.id, programId: v.programId, levelId: v.levelId ?? null, classId: v.classId ?? null }], { expiresAt: null, batch: null, replace: false });
    return { ok: true, message: `Siswa ${st.studentCode} ditambahkan.`, data: { id: st.id, tokens } };
  });
}

export async function updateStudentAction(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    if (!isUuid(id)) throw new ActionError("Siswa tidak ditemukan.");
    const parsed = parseForm(z.object({ ...profile, status: z.enum(["active", "inactive", "graduated", "archived"]), photoUrl: zOptional(300) }), fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    if (v.photoUrl && !/^\/(media|api\/files|images)\//.test(v.photoUrl)) throw new ActionError("Foto harus diupload melalui sistem.");
    const r = await db.update(students).set({ ...v, archivedAt: v.status === "archived" ? new Date() : null, updatedAt: new Date() }).where(eq(students.id, id)).returning({ userId: students.userId, name: students.fullName });
    if (!r.length) throw new ActionError("Siswa tidak ditemukan.");
    if (r[0].userId && v.status !== "active") await destroyAllSessionsForUser(r[0].userId);
    await audit(me, "student.update", { entityType: "student", entityId: id, summary: r[0].name });
    return { ok: true, message: "Data siswa disimpan." };
  });
}

const enrSchema = z.object({ programId: zUuid(), levelId: zOptUuid(), classId: zOptUuid(), status: z.enum(["active", "completed", "suspended", "cancelled"]), startDate: zDate(), endDate: zDate() });

export async function saveEnrollmentAction(studentId: string, enrollmentId: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    if (!isUuid(studentId) || (enrollmentId && !isUuid(enrollmentId))) throw new ActionError("Data tidak ditemukan.");
    const parsed = parseForm(enrSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    await checkLevel(v.programId, v.levelId);
    await checkClass(v.programId, v.classId);
    await db.transaction(async (tx) => {
      if (v.classId && ["active", "suspended"].includes(v.status)) await reserveSeat(tx, v.classId, studentId);
      if (enrollmentId) {
        const r = await tx.update(studentEnrollments).set({ ...v, updatedAt: new Date() }).where(and(eq(studentEnrollments.id, enrollmentId), eq(studentEnrollments.studentId, studentId))).returning({ id: studentEnrollments.id });
        if (!r.length) throw new ActionError("Pendaftaran tidak ditemukan.");
      } else await tx.insert(studentEnrollments).values({ ...v, studentId });
      await syncStudentClasses(tx, studentId);
    });
    await audit(me, enrollmentId ? "enrollment.update" : "enrollment.create", { entityType: "student", entityId: studentId });
    return { ok: true, message: "Pendaftaran disimpan." };
  });
}

export async function deleteEnrollmentAction(studentId: string, enrollmentId: string): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    await db.transaction(async (tx) => {
      await tx.delete(studentEnrollments).where(and(eq(studentEnrollments.id, enrollmentId), eq(studentEnrollments.studentId, studentId)));
      await syncStudentClasses(tx, studentId);
    });
    await audit(me, "enrollment.delete", { entityType: "student", entityId: studentId });
    return { ok: true, message: "Pendaftaran dihapus." };
  });
}

const gSchema = z.object({ name: zRequired(120, "Nama wali wajib diisi."), relationship: zOptional(40), phone: zPhone(), email: zEmail(), isPrimary: zBool() });
export async function saveGuardianAction(studentId: string, guardianId: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    const parsed = parseForm(gSchema, fd);
    if (parsed.error) return parsed.error;
    if (guardianId) await db.update(guardians).set({ ...parsed.data, updatedAt: new Date() }).where(and(eq(guardians.id, guardianId), eq(guardians.studentId, studentId)));
    else await db.insert(guardians).values({ ...parsed.data, studentId });
    await audit(me, "guardian.save", { entityType: "student", entityId: studentId });
    return { ok: true, message: "Data wali disimpan." };
  });
}
export async function deleteGuardianAction(studentId: string, guardianId: string): Promise<ActionState> {
  return act(async () => {
    await assertStaff("students.manage");
    await db.delete(guardians).where(and(eq(guardians.id, guardianId), eq(guardians.studentId, studentId)));
    return { ok: true, message: "Wali dihapus." };
  });
}

/** Admin reset: temporary password shown ONCE, student must change it at next login. */
export async function resetStudentPasswordAction(studentId: string): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    const [s] = await db.select({ userId: students.userId, code: students.studentCode, name: students.fullName }).from(students).where(eq(students.id, studentId)).limit(1);
    if (!s?.userId) throw new ActionError("Siswa belum mengaktifkan akun. Buat token aktivasi sebagai gantinya.");
    const temp = `NW${randomBytes(6).toString("base64url").replace(/[-_]/g, "x")}7`;
    await db.update(users).set({ passwordHash: await hashPassword(temp), mustChangePassword: true, updatedAt: new Date() }).where(eq(users.id, s.userId));
    await destroyAllSessionsForUser(s.userId);
    await audit(me, "student.password_reset", { entityType: "student", entityId: studentId, summary: `${s.name} (${s.code})` });
    return { ok: true, message: "Password sementara dibuat.", data: { secrets: [{ label: "Login (ID Siswa)", value: s.code.toLowerCase() }, { label: "Password sementara", value: temp, secret: true }] } };
  });
}

export async function setStudentAccountStatusAction(studentId: string, status: "active" | "inactive"): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("students.manage");
    const [s] = await db.select({ userId: students.userId }).from(students).where(eq(students.id, studentId)).limit(1);
    if (!s?.userId) throw new ActionError("Akun belum aktif.");
    await db.update(users).set({ status, updatedAt: new Date() }).where(eq(users.id, s.userId));
    if (status !== "active") await destroyAllSessionsForUser(s.userId);
    await audit(me, status === "active" ? "student.account_enable" : "student.account_suspend", { entityType: "student", entityId: studentId });
    return { ok: true, message: status === "active" ? "Akun diaktifkan." : "Akun dinonaktifkan dan semua sesi diakhiri." };
  });
}

/* ------------------------------------------------------------ tokens */
const genSchema = z.object({
  mode: z.enum(["student", "class", "batch", "program"]),
  studentId: zOptUuid(),
  classId: zOptUuid(),
  programId: zOptUuid(),
  batchKey: zOptional(80),
  expiresOn: zDate(),
  batchLabel: zOptional(80),
  replace: zBool(),
});

export async function generateTokensAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("tokens.manage");
    const parsed = parseForm(genSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    // eligible students: active, not activated, with an active enrollment matching the target
    const conds = [eq(students.status, "active"), isNull(students.userId), eq(studentEnrollments.status, "active")];
    if (v.mode === "student") { if (!v.studentId) throw new ActionError("Pilih siswa."); conds.push(eq(students.id, v.studentId)); }
    if (v.mode === "class") { if (!v.classId) throw new ActionError("Pilih kelas."); conds.push(eq(studentEnrollments.classId, v.classId)); }
    if (v.mode === "program") { if (!v.programId) throw new ActionError("Pilih program."); conds.push(eq(studentEnrollments.programId, v.programId)); }
    if (v.mode === "batch") {
      if (!v.batchKey) throw new ActionError("Pilih batch.");
      const cs = await db.select({ id: classes.id }).from(classes).where(eq(classes.batch, v.batchKey));
      if (!cs.length) throw new ActionError("Batch tidak ditemukan.");
      conds.push(inArray(studentEnrollments.classId, cs.map((c) => c.id)));
    }
    const rows = await db.select({ studentId: students.id, programId: studentEnrollments.programId, levelId: studentEnrollments.levelId, classId: studentEnrollments.classId }).from(students).innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id)).where(and(...conds));
    const seen = new Set<string>();
    let targets: TokenTarget[] = rows.filter((r) => !seen.has(r.studentId) && seen.add(r.studentId));
    if (v.mode === "student" && !targets.length) {
      const [s] = await db.select({ userId: students.userId, status: students.status }).from(students).where(eq(students.id, v.studentId!)).limit(1);
      throw new ActionError(!s ? "Siswa tidak ditemukan." : s.userId ? "Siswa sudah mengaktifkan akun." : s.status !== "active" ? "Siswa tidak berstatus aktif." : "Siswa belum memiliki pendaftaran program aktif.");
    }
    let skipped = 0;
    if (!v.replace && targets.length) {
      const has = new Set((await db.selectDistinct({ id: accessTokens.studentId }).from(accessTokens).where(and(inArray(accessTokens.studentId, targets.map((t) => t.studentId)), usableTokenWhere()))).map((r) => r.id));
      skipped = targets.filter((t) => has.has(t.studentId)).length;
      targets = targets.filter((t) => !has.has(t.studentId));
      if (v.mode === "student" && !targets.length) throw new ActionError("Siswa sudah memiliki token aktif. Centang \"Ganti token\" untuk membuat yang baru.");
    }
    if (!targets.length) return { ok: false, message: skipped ? `Semua siswa (${skipped}) sudah memiliki token aktif.` : "Tidak ada siswa yang memenuhi syarat." };
    if (targets.length > 500) throw new ActionError("Maksimal 500 token per proses.");
    const tokens = await issueTokens(me, targets, { expiresAt: v.expiresOn ? endOfDayWita(v.expiresOn) : null, batch: v.batchLabel ?? null, replace: v.replace });
    return { ok: true, message: `${tokens.length} token dibuat.`, data: { tokens, skipped } };
  });
}

export async function revokeTokenAction(tokenId: string): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("tokens.manage");
    const r = await db.update(accessTokens).set({ status: "revoked", revokedAt: new Date(), revokedById: me.id }).where(and(eq(accessTokens.id, tokenId), eq(accessTokens.status, "active"))).returning({ studentId: accessTokens.studentId, hint: accessTokens.tokenHint });
    if (!r.length) throw new ActionError("Token tidak aktif.");
    await logTokenEvent("revoked", { tokenId, studentId: r[0].studentId, actorUserId: me.id });
    await audit(me, "token.revoke", { entityType: "access_token", entityId: tokenId, summary: `…${r[0].hint}` });
    return { ok: true, message: "Token dicabut." };
  });
}

