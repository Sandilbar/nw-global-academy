"use server";
import { and, asc, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessmentAnswers, assessmentAttempts, assessmentOptions, assessmentQuestions, assessments, courses } from "@/db/schema";
import { type ActionState, parseForm, runAction, zBool, zInt, zOptInt, zOptional, zOptUuid, zRequired, zUuid } from "@/lib/actions";
import { assertStaff, type SessionUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { fromDateTimeLocal } from "@/lib/utils";
import { getLearningScope, workInScope } from "@/components/admin/learning/server/scope";
import { notifyStudent } from "@/components/admin/learning/server/grading";
import { upsertBestGrade } from "@/app/student/_lib/assessment";

const UUID = /^[0-9a-f-]{36}$/i;
async function loadScoped(me: SessionUser, id: string) {
  if (!UUID.test(id)) return null;
  const [r] = await db.select({ a: assessments, c: courses }).from(assessments).innerJoin(courses, eq(courses.id, assessments.courseId)).where(eq(assessments.id, id)).limit(1);
  if (!r) return null;
  return workInScope(await getLearningScope(me), r.c, r.a.classId) ? r : null;
}

const schema = z.object({
  courseId: zUuid(), classId: zOptUuid(), title: zRequired(200, "Judul wajib diisi."), description: zOptional(3000),
  kind: z.enum(["quiz", "placement", "level_test", "exam"]).optional(),
  timeLimitMinutes: zOptInt(1, 600), randomizeQuestions: zBool(), passingScore: zInt(0, 100), maxAttempts: zOptInt(1, 50), showCorrectAnswers: zBool(),
  availableFrom: zOptional(20), availableUntil: zOptional(20), status: z.enum(["draft", "published", "closed"]),
});

export async function saveAssessmentAction(id: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("assessments.manage");
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const { kind: _k, ...v } = parsed.data;
    void _k;
    const [c] = await db.select().from(courses).where(eq(courses.id, v.courseId)).limit(1);
    const scope = await getLearningScope(me);
    if (!c || !workInScope(scope, c, v.classId ?? null)) return { ok: false, message: "Anda tidak memiliki akses ke kursus/kelas ini." };
    if (!scope.all && !v.classId) return { ok: false, fieldErrors: { classId: "Tutor wajib memilih kelas." }, message: "Pilih kelas Anda." };
    const row = { ...v, availableFrom: v.availableFrom ? fromDateTimeLocal(v.availableFrom) : null, availableUntil: v.availableUntil ? fromDateTimeLocal(v.availableUntil) : null, updatedAt: new Date() };
    if (row.availableFrom && row.availableUntil && row.availableUntil <= row.availableFrom) return { ok: false, message: "Waktu tutup harus setelah waktu buka." };
    let sid = id;
    if (id) {
      if (!(await loadScoped(me, id))) return { ok: false, message: "Quiz tidak ditemukan." };
      await db.update(assessments).set(row).where(eq(assessments.id, id));
    } else sid = (await db.insert(assessments).values({ ...row, createdById: me.id }).returning({ id: assessments.id }))[0].id;
    if (v.status === "published") {
      const [{ n }] = await db.select({ n: count() }).from(assessmentQuestions).where(eq(assessmentQuestions.assessmentId, sid!));
      if (!n) await db.update(assessments).set({ status: "draft" }).where(eq(assessments.id, sid!));
      if (!n) return { ok: true, message: "Disimpan sebagai draft — tambahkan soal dulu sebelum publikasi.", data: { id: sid } };
    }
    await audit(me, id ? "assessment.update" : "assessment.create", { entityType: "assessment", entityId: sid!, summary: v.title });
    return { ok: true, message: "Quiz disimpan.", data: { id: sid } };
  });
}

export async function deleteAssessmentAction(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("assessments.manage");
    if (!(await loadScoped(me, id))) return { ok: false, message: "Quiz tidak ditemukan." };
    const [{ n }] = await db.select({ n: count() }).from(assessmentAttempts).where(eq(assessmentAttempts.assessmentId, id));
    if (n) return { ok: false, message: "Quiz sudah dikerjakan siswa. Ubah status menjadi Ditutup sebagai gantinya." };
    await db.delete(assessments).where(eq(assessments.id, id));
    await audit(me, "assessment.delete", { entityType: "assessment", entityId: id });
    return { ok: true, message: "Quiz dihapus." };
  });
}

const qSchema = z.object({ type: z.enum(["multiple_choice", "true_false", "fill_blank", "short_answer"]), prompt: zRequired(3000, "Pertanyaan wajib diisi."), points: z.coerce.number().min(0).max(100), options: z.string().max(5000).optional(), accepted: z.string().max(3000).optional(), explanation: zOptional(2000) });

export async function saveQuestionAction(assessmentId: string, questionId: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("assessments.manage");
    if (!(await loadScoped(me, assessmentId))) return { ok: false, message: "Quiz tidak ditemukan." };
    const [{ n: attempts }] = await db.select({ n: count() }).from(assessmentAttempts).where(eq(assessmentAttempts.assessmentId, assessmentId));
    const parsed = parseForm(qSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    let opts: { text: string; isCorrect: boolean }[] = [];
    if (v.type === "multiple_choice") {
      opts = (v.options ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 10).map((l) => ({ text: l.replace(/^\*\s*/, "").slice(0, 500), isCorrect: l.startsWith("*") }));
      if (opts.length < 2) return { ok: false, fieldErrors: { options: "Minimal 2 pilihan." }, message: "Minimal 2 pilihan jawaban." };
      if (opts.filter((o) => o.isCorrect).length !== 1) return { ok: false, fieldErrors: { options: "Tandai tepat satu jawaban benar dengan * di depan." }, message: "Tandai satu jawaban benar." };
    }
    if (v.type === "true_false") {
      const t = (v.accepted ?? "").trim().toLowerCase();
      if (!["true", "false"].includes(t)) return { ok: false, fieldErrors: { accepted: "Isi true atau false." }, message: "Kunci jawaban harus true/false." };
      opts = [{ text: "True", isCorrect: t === "true" }, { text: "False", isCorrect: t === "false" }];
    }
    const accepted = v.type === "fill_blank" ? (v.accepted ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20) : [];
    if (v.type === "fill_blank" && !accepted.length) return { ok: false, fieldErrors: { accepted: "Isi minimal satu jawaban yang diterima." }, message: "Isi kunci jawaban." };
    if (questionId && attempts > 0) {
      const [old] = await db.select({ type: assessmentQuestions.type }).from(assessmentQuestions).where(eq(assessmentQuestions.id, questionId)).limit(1);
      if (old && old.type !== v.type) return { ok: false, message: "Jenis soal tidak bisa diubah setelah quiz dikerjakan." };
    }
    await db.transaction(async (tx) => {
      let qid = questionId;
      const row = { type: v.type, prompt: v.prompt, points: v.points, acceptedAnswers: accepted, explanation: v.explanation ?? null };
      if (qid) await tx.update(assessmentQuestions).set(row).where(and(eq(assessmentQuestions.id, qid), eq(assessmentQuestions.assessmentId, assessmentId)));
      else {
        const [{ n }] = await tx.select({ n: count() }).from(assessmentQuestions).where(eq(assessmentQuestions.assessmentId, assessmentId));
        qid = (await tx.insert(assessmentQuestions).values({ ...row, assessmentId, sortOrder: Number(n) }).returning({ id: assessmentQuestions.id }))[0].id;
      }
      if (opts.length || v.type === "fill_blank" || v.type === "short_answer") {
        const existing = await tx.select().from(assessmentOptions).where(eq(assessmentOptions.questionId, qid!)).orderBy(asc(assessmentOptions.sortOrder));
        // keep option ids stable (answers reference them): update in place, add/remove the tail
        for (const [i, o] of opts.entries()) {
          if (existing[i]) await tx.update(assessmentOptions).set({ text: o.text, isCorrect: o.isCorrect, sortOrder: i }).where(eq(assessmentOptions.id, existing[i].id));
          else await tx.insert(assessmentOptions).values({ questionId: qid!, text: o.text, isCorrect: o.isCorrect, sortOrder: i });
        }
        for (const e of existing.slice(opts.length)) await tx.delete(assessmentOptions).where(eq(assessmentOptions.id, e.id));
      }
    });
    await audit(me, "question.save", { entityType: "assessment", entityId: assessmentId });
    return { ok: true, message: "Soal disimpan." };
  });
}

export async function deleteQuestionAction(assessmentId: string, questionId: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("assessments.manage");
    if (!(await loadScoped(me, assessmentId))) return { ok: false, message: "Quiz tidak ditemukan." };
    const [{ n }] = await db.select({ n: count() }).from(assessmentAttempts).where(eq(assessmentAttempts.assessmentId, assessmentId));
    if (n) return { ok: false, message: "Soal tidak bisa dihapus setelah quiz dikerjakan siswa." };
    await db.delete(assessmentQuestions).where(and(eq(assessmentQuestions.id, questionId), eq(assessmentQuestions.assessmentId, assessmentId)));
    return { ok: true, message: "Soal dihapus." };
  });
}

/** Manual grading of an attempt (short answers) + optional overall feedback. */
export async function gradeAttemptAction(attemptId: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("grades.manage");
    if (!UUID.test(attemptId)) return { ok: false, message: "Percobaan tidak ditemukan." };
    const [at] = await db.select().from(assessmentAttempts).where(eq(assessmentAttempts.id, attemptId)).limit(1);
    if (!at || at.status === "in_progress") return { ok: false, message: "Percobaan belum dikumpulkan." };
    const r = await loadScoped(me, at.assessmentId);
    if (!r) return { ok: false, message: "Quiz tidak ditemukan." };
    const qs = await db.select().from(assessmentQuestions).where(eq(assessmentQuestions.assessmentId, at.assessmentId));
    const answers = await db.select().from(assessmentAnswers).where(eq(assessmentAnswers.attemptId, attemptId));
    const byQ = new Map(answers.map((a) => [a.questionId, a]));
    await db.transaction(async (tx) => {
      let score = 0, max = 0;
      for (const q of qs.filter((x) => at.questionOrder.includes(x.id))) {
        max += q.points;
        const a = byQ.get(q.id);
        const raw = fd.get(`p_${q.id}`);
        if (q.type === "short_answer" && typeof raw === "string" && raw !== "") {
          const pts = Math.max(0, Math.min(q.points, Number(raw) || 0));
          if (a) await tx.update(assessmentAnswers).set({ pointsAwarded: pts, isCorrect: pts >= q.points }).where(eq(assessmentAnswers.id, a.id));
          else await tx.insert(assessmentAnswers).values({ attemptId, questionId: q.id, pointsAwarded: pts, isCorrect: pts >= q.points });
          score += pts;
        } else score += a?.pointsAwarded ?? 0;
      }
      const pct = max ? (score / max) * 100 : 0;
      const pendingManual = qs.some((q) => q.type === "short_answer" && at.questionOrder.includes(q.id) && byQ.get(q.id)?.textAnswer && byQ.get(q.id)?.pointsAwarded == null && (fd.get(`p_${q.id}`) ?? "") === "");
      const feedback = String(fd.get("feedback") ?? "").slice(0, 3000) || null;
      await tx.update(assessmentAttempts).set({ score, maxScore: max, percent: pct, passed: pendingManual ? null : pct >= r.a.passingScore, status: pendingManual ? "submitted" : "graded", feedback, gradedById: me.id, gradedAt: new Date() }).where(eq(assessmentAttempts.id, attemptId));
      if (!pendingManual) {
        await upsertBestGrade(tx, at.studentId, r.a);
        await notifyStudent(tx, at.studentId, { title: `Hasil quiz: ${r.a.title}`, link: `/student/assessments/attempt/${attemptId}` });
      }
    });
    await audit(me, "attempt.grade", { entityType: "assessment_attempt", entityId: attemptId });
    return { ok: true, message: "Nilai disimpan." };
  });
}
