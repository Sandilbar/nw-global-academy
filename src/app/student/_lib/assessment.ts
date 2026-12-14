import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  assessmentAnswers,
  assessmentAttempts,
  assessmentOptions,
  assessmentQuestions,
  assessments,
  courses,
  grades,
  studentEnrollments,
} from "@/db/schema";

/** Network-latency tolerance for answers that arrive right at the deadline (auto-submit). */
export const ANSWER_GRACE_MS = 2000;

export type AttemptRow = typeof assessmentAttempts.$inferSelect;

export function isPastDeadline(attempt: { deadlineAt: Date | null }, now = new Date(), grace = ANSWER_GRACE_MS) {
  return !!attempt.deadlineAt && now.getTime() > attempt.deadlineAt.getTime() + grace;
}

/** Case/whitespace-insensitive comparison key for fill-in-the-blank answers. */
export function normalizeAnswer(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!?;:,]+$/, "")
    .trim();
}

const CHOICE = new Set(["multiple_choice", "true_false"]);

/** Load the attempt FOR UPDATE (serialises save / submit / finalize). Must belong to the student. */
export async function lockAttempt(tx: Tx, attemptId: string, studentId: string): Promise<AttemptRow | null> {
  const [a] = await tx
    .select()
    .from(assessmentAttempts)
    .where(and(eq(assessmentAttempts.id, attemptId), eq(assessmentAttempts.studentId, studentId)))
    .for("update")
    .limit(1);
  return a ?? null;
}

/**
 * Upsert answers from FormData fields `q_<questionId>` (only questions of this attempt; options must belong
 * to their question). Absent fields are left untouched. Correctness is NOT computed here.
 */
export async function upsertAnswersFromForm(tx: Tx, attempt: AttemptRow, fd: FormData) {
  const qIds = attempt.questionOrder;
  if (!qIds.length) return 0;
  const qs = await tx
    .select({ id: assessmentQuestions.id, type: assessmentQuestions.type })
    .from(assessmentQuestions)
    .where(and(eq(assessmentQuestions.assessmentId, attempt.assessmentId), inArray(assessmentQuestions.id, qIds)));
  const choiceIds = qs.filter((q) => CHOICE.has(q.type)).map((q) => q.id);
  const opts = choiceIds.length
    ? await tx.select({ id: assessmentOptions.id, questionId: assessmentOptions.questionId }).from(assessmentOptions).where(inArray(assessmentOptions.questionId, choiceIds))
    : [];
  const optKey = new Set(opts.map((o) => `${o.questionId}:${o.id}`));
  const hasOptions = new Set(opts.map((o) => o.questionId));

  const values: { attemptId: string; questionId: string; optionId: string | null; textAnswer: string | null }[] = [];
  for (const q of qs) {
    const raw = fd.get(`q_${q.id}`);
    if (raw === null || typeof raw !== "string") continue;
    if (CHOICE.has(q.type) && hasOptions.has(q.id)) {
      if (optKey.has(`${q.id}:${raw}`)) values.push({ attemptId: attempt.id, questionId: q.id, optionId: raw, textAnswer: null });
    } else if (q.type === "true_false") {
      // fallback for true/false questions without option rows
      if (raw === "true" || raw === "false") values.push({ attemptId: attempt.id, questionId: q.id, optionId: null, textAnswer: raw });
    } else {
      const text = raw.slice(0, 5000);
      values.push({ attemptId: attempt.id, questionId: q.id, optionId: null, textAnswer: text.trim() ? text : null });
    }
  }
  if (values.length) {
    await tx
      .insert(assessmentAnswers)
      .values(values)
      .onConflictDoUpdate({
        target: [assessmentAnswers.attemptId, assessmentAnswers.questionId],
        set: { optionId: sql`excluded.option_id`, textAnswer: sql`excluded.text_answer` },
      });
  }
  return values.length;
}

/**
 * Grade and close an in-progress attempt (caller holds the row lock via lockAttempt).
 * Auto-grades multiple_choice / true_false / fill_blank; short_answer stays for manual grading
 * (status 'submitted'), otherwise 'graded' + best-attempt gradebook upsert.
 */
export async function finalizeAttemptTx(tx: Tx, attempt: AttemptRow): Promise<{ finalized: boolean; status: AttemptRow["status"] }> {
  if (attempt.status !== "in_progress") return { finalized: false, status: attempt.status };
  const [assessment] = await tx.select().from(assessments).where(eq(assessments.id, attempt.assessmentId)).limit(1);
  if (!assessment) return { finalized: false, status: attempt.status };

  let qs = await tx.select().from(assessmentQuestions).where(eq(assessmentQuestions.assessmentId, attempt.assessmentId));
  if (attempt.questionOrder.length) {
    const order = new Map(attempt.questionOrder.map((id, i) => [id, i]));
    qs = qs.filter((q) => order.has(q.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  }
  const qIds = qs.map((q) => q.id);
  const [opts, answers] = await Promise.all([
    qIds.length ? tx.select().from(assessmentOptions).where(inArray(assessmentOptions.questionId, qIds)) : Promise.resolve([]),
    tx.select().from(assessmentAnswers).where(eq(assessmentAnswers.attemptId, attempt.id)),
  ]);
  const ansBy = new Map(answers.map((a) => [a.questionId, a]));

  let score = 0;
  let max = 0;
  let pendingManual = false;
  const graded: { attemptId: string; questionId: string; isCorrect: boolean | null; pointsAwarded: number | null }[] = [];
  for (const q of qs) {
    max += q.points;
    const a = ansBy.get(q.id);
    let correct: boolean | null;
    if (CHOICE.has(q.type)) {
      if (a?.optionId) correct = opts.some((o) => o.id === a.optionId && o.questionId === q.id && o.isCorrect);
      else if (a?.textAnswer && q.acceptedAnswers.length) correct = q.acceptedAnswers.some((x) => normalizeAnswer(x) === normalizeAnswer(a.textAnswer!));
      else correct = false;
    } else if (q.type === "fill_blank") {
      const t = a?.textAnswer ?? "";
      correct = !!t.trim() && q.acceptedAnswers.some((x) => normalizeAnswer(x) === normalizeAnswer(t));
    } else {
      // short_answer: blank → 0 points, otherwise manual grading
      if (!a?.textAnswer?.trim()) correct = false;
      else {
        correct = null;
        pendingManual = true;
      }
    }
    const pts = correct === null ? null : correct ? q.points : 0;
    if (pts !== null) score += pts;
    graded.push({ attemptId: attempt.id, questionId: q.id, isCorrect: correct, pointsAwarded: pts });
  }
  if (graded.length) {
    await tx
      .insert(assessmentAnswers)
      .values(graded)
      .onConflictDoUpdate({
        target: [assessmentAnswers.attemptId, assessmentAnswers.questionId],
        set: { isCorrect: sql`excluded.is_correct`, pointsAwarded: sql`excluded.points_awarded` },
      });
  }
  const pct = max > 0 ? Math.round((score / max) * 10000) / 100 : 0;
  const status = pendingManual ? "submitted" : "graded";
  const updated = await tx
    .update(assessmentAttempts)
    .set({
      status,
      submittedAt: new Date(),
      score,
      maxScore: max,
      percent: pct,
      passed: pendingManual ? null : pct >= assessment.passingScore,
    })
    .where(and(eq(assessmentAttempts.id, attempt.id), eq(assessmentAttempts.status, "in_progress")))
    .returning({ id: assessmentAttempts.id });
  if (!updated.length) return { finalized: false, status: attempt.status };

  if (status === "graded") await upsertBestGrade(tx, attempt.studentId, assessment);
  return { finalized: true, status };
}

/** Gradebook: one row per (student, assessment) holding the best graded attempt. */
export async function upsertBestGrade(tx: Tx, studentId: string, assessment: typeof assessments.$inferSelect) {
  const [best] = await tx
    .select({ score: assessmentAttempts.score, maxScore: assessmentAttempts.maxScore })
    .from(assessmentAttempts)
    .where(and(eq(assessmentAttempts.assessmentId, assessment.id), eq(assessmentAttempts.studentId, studentId), eq(assessmentAttempts.status, "graded")))
    .orderBy(desc(assessmentAttempts.percent), desc(assessmentAttempts.score))
    .limit(1);
  if (!best) return;
  let classId = assessment.classId;
  if (!classId) {
    const [course] = await tx.select({ programId: courses.programId, levelId: courses.levelId }).from(courses).where(eq(courses.id, assessment.courseId)).limit(1);
    if (course) {
      const enr = await tx
        .select({ classId: studentEnrollments.classId, levelId: studentEnrollments.levelId })
        .from(studentEnrollments)
        .where(and(eq(studentEnrollments.studentId, studentId), eq(studentEnrollments.programId, course.programId), eq(studentEnrollments.status, "active")));
      classId = (enr.find((e) => !course.levelId || e.levelId === course.levelId)?.classId) ?? null;
    }
  }
  await tx
    .insert(grades)
    .values({
      studentId,
      courseId: assessment.courseId,
      classId,
      sourceType: "assessment",
      sourceId: assessment.id,
      title: assessment.title,
      score: best.score ?? 0,
      maxScore: best.maxScore ?? 0,
    })
    .onConflictDoUpdate({
      target: [grades.studentId, grades.sourceType, grades.sourceId],
      set: { score: best.score ?? 0, maxScore: best.maxScore ?? 0, title: assessment.title, courseId: assessment.courseId, updatedAt: new Date() },
    });
}

/** Finalize (own transaction). Used for expired attempts discovered on page load / start. */
export async function finalizeAttempt(attemptId: string, studentId: string) {
  return db.transaction(async (tx) => {
    const a = await lockAttempt(tx, attemptId, studentId);
    if (!a) return { finalized: false, status: null };
    return finalizeAttemptTx(tx, a);
  });
}
