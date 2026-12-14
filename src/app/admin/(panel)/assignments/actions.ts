"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignmentSubmissions, assignments, courses, lessons, modules } from "@/db/schema";
import { type ActionState, parseForm, runAction, zBool, zInt, zOptional, zOptUuid, zRequired, zUuid } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { sanitizeRichText } from "@/lib/sanitize";
import { fromDateTimeLocal } from "@/lib/utils";
import { getLearningScope, workInScope } from "@/components/admin/learning/server/scope";
import { notifyStudent, resolveStudentClass, upsertSourceGrade } from "@/components/admin/learning/server/grading";

const UUID = /^[0-9a-f-]{36}$/i;
const schema = z.object({
  courseId: zUuid(),
  moduleId: zOptUuid(),
  lessonId: zOptUuid(),
  classId: zOptUuid(),
  title: zRequired(200, "Judul wajib diisi."),
  instructions: z.string().max(100_000).optional(),
  deadline: zOptional(20),
  attachmentAssetId: zOptUuid(),
  maxScore: zInt(1, 1000),
  allowLate: zBool(),
  status: z.enum(["draft", "published", "closed"]),
});

export async function saveAssignmentAction(id: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("assignments.manage");
    if (id && !UUID.test(id)) return { ok: false, message: "Tugas tidak ditemukan." };
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    const types = fd.getAll("submissionTypes").map(String).filter((t) => ["file", "image", "text", "link"].includes(t)) as ("file" | "image" | "text" | "link")[];
    if (!types.length) return { ok: false, message: "Pilih minimal satu jenis pengumpulan." };
    const [c] = await db.select().from(courses).where(eq(courses.id, v.courseId)).limit(1);
    if (!c) return { ok: false, message: "Kursus tidak ditemukan." };
    const scope = await getLearningScope(me);
    if (!workInScope(scope, c, v.classId ?? null)) return { ok: false, message: "Anda tidak memiliki akses ke kursus/kelas ini." };
    if (!scope.all && !v.classId) return { ok: false, fieldErrors: { classId: "Tutor wajib memilih kelas." }, message: "Pilih kelas Anda." };
    if (v.moduleId && !(await db.select({ id: modules.id }).from(modules).where(and(eq(modules.id, v.moduleId), eq(modules.courseId, c.id))).limit(1)).length) return { ok: false, message: "Modul tidak sesuai kursus." };
    if (v.lessonId && !(await db.select({ id: lessons.id }).from(lessons).where(and(eq(lessons.id, v.lessonId), eq(lessons.courseId, c.id))).limit(1)).length) return { ok: false, message: "Materi tidak sesuai kursus." };
    const row = { ...v, instructions: v.instructions ? sanitizeRichText(v.instructions) : null, deadline: v.deadline ? fromDateTimeLocal(v.deadline) : null, submissionTypes: types, updatedAt: new Date() };
    let sid = id;
    if (id) {
      const [old] = await db.select({ a: assignments, c: courses }).from(assignments).innerJoin(courses, eq(courses.id, assignments.courseId)).where(eq(assignments.id, id)).limit(1);
      if (!old || !workInScope(scope, old.c, old.a.classId)) return { ok: false, message: "Tugas tidak ditemukan." };
      await db.update(assignments).set(row).where(eq(assignments.id, id));
    } else sid = (await db.insert(assignments).values({ ...row, createdById: me.id }).returning({ id: assignments.id }))[0].id;
    await audit(me, id ? "assignment.update" : "assignment.create", { entityType: "assignment", entityId: sid!, summary: v.title });
    return { ok: true, message: "Tugas disimpan.", data: { id: sid } };
  });
}

export async function deleteAssignmentAction(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("assignments.manage");
    const scope = await getLearningScope(me);
    const [old] = await db.select({ a: assignments, c: courses }).from(assignments).innerJoin(courses, eq(courses.id, assignments.courseId)).where(eq(assignments.id, id)).limit(1);
    if (!old || !workInScope(scope, old.c, old.a.classId)) return { ok: false, message: "Tugas tidak ditemukan." };
    const subs = await db.select({ id: assignmentSubmissions.id }).from(assignmentSubmissions).where(eq(assignmentSubmissions.assignmentId, id)).limit(1);
    if (subs.length) return { ok: false, message: "Tugas sudah memiliki pengumpulan siswa. Ubah status menjadi Ditutup sebagai gantinya." };
    await db.delete(assignments).where(eq(assignments.id, id));
    await audit(me, "assignment.delete", { entityType: "assignment", entityId: id, summary: old.a.title });
    return { ok: true, message: "Tugas dihapus." };
  });
}

const reviewSchema = z.object({ score: z.union([z.literal(""), z.coerce.number().min(0).max(1000)]).optional(), feedback: zOptional(5000), status: z.enum(["reviewed", "revision_required", "completed"]) });

export async function reviewSubmissionAction(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("submissions.review");
    const parsed = parseForm(reviewSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    const [row] = await db.select({ s: assignmentSubmissions, a: assignments, c: courses }).from(assignmentSubmissions).innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId)).innerJoin(courses, eq(courses.id, assignments.courseId)).where(eq(assignmentSubmissions.id, id)).limit(1);
    const scope = await getLearningScope(me);
    if (!row || !workInScope(scope, row.c, row.a.classId)) return { ok: false, message: "Pengumpulan tidak ditemukan." };
    if (!scope.all && !row.a.classId) {
      const cls = await resolveStudentClass(db as never, row.s.studentId, row.c, null);
      if (!cls || !scope.classIds.includes(cls)) return { ok: false, message: "Siswa ini bukan di kelas Anda." };
    }
    const score = v.score === "" || v.score === undefined ? null : Number(v.score);
    if (score !== null && score > row.a.maxScore) return { ok: false, fieldErrors: { score: `Maksimal ${row.a.maxScore}.` }, message: `Nilai maksimal ${row.a.maxScore}.` };
    if (v.status !== "revision_required" && score === null) return { ok: false, fieldErrors: { score: "Isi nilai." }, message: "Isi nilai, atau pilih status Perlu revisi." };
    await db.transaction(async (tx) => {
      await tx.update(assignmentSubmissions).set({ score, feedback: v.feedback ?? null, status: v.status, reviewedById: me.id, reviewedAt: new Date(), updatedAt: new Date() }).where(eq(assignmentSubmissions.id, id));
      if (score !== null) {
        const classId = await resolveStudentClass(tx, row.s.studentId, row.c, row.a.classId);
        await upsertSourceGrade(tx, { studentId: row.s.studentId, sourceType: "assignment", sourceId: row.a.id, courseId: row.c.id, classId, title: row.a.title, score, maxScore: row.a.maxScore, feedback: v.feedback ?? null, gradedById: me.id });
      }
      await notifyStudent(tx, row.s.studentId, { title: v.status === "revision_required" ? `Tugas perlu revisi: ${row.a.title}` : `Tugas dinilai: ${row.a.title}`, link: `/student/assignments/${row.a.id}` });
    });
    await audit(me, "submission.review", { entityType: "submission", entityId: id, summary: `${row.a.title}: ${score ?? "-"} (${v.status})` });
    return { ok: true, message: "Penilaian disimpan." };
  });
}
