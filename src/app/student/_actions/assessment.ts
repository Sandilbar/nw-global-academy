"use server";
import { redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { assessmentAttempts, assessmentQuestions } from "@/db/schema";
import { getAccessibleAssessment, getStudentAccess } from "@/lib/access";
import { type ActionState, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/audit";
import { assertPortalStudent, isUuid } from "../_lib/guard";
import { finalizeAttemptTx, isPastDeadline, lockAttempt, upsertAnswersFromForm } from "../_lib/assessment";
import { getAttempts, getQuestionCounts, summarizeAssessment } from "../_lib/queries";

function shuffle<T>(a: T[]) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Start (or resume) an attempt. Eligibility is re-checked server-side. */
export async function startAttemptAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let attemptId: string | null = null;
  const res = await runAction(async () => {
    const me = await assertPortalStudent();
    const id = String(fd.get("assessmentId") ?? "");
    if (!isUuid(id)) return { ok: false, message: "Quiz tidak ditemukan." };
    const access = await getStudentAccess(me.student.id);
    const row = await getAccessibleAssessment(access, id);
    if (!row) return { ok: false, message: "Quiz tidak ditemukan." };
    const a = row.assessment;
    const [attempts, counts] = await Promise.all([getAttempts(me.student.id, [a.id]), getQuestionCounts([a.id])]);
    const sum = summarizeAssessment(a, attempts, counts.get(a.id) ?? 0);
    if (sum.inProgress) {
      attemptId = sum.inProgress.id;
      return { ok: true };
    }
    if (!sum.canStart) return { ok: false, message: sum.window !== "open" ? "Quiz tidak sedang dibuka." : "Kesempatan mengerjakan quiz sudah habis." };
    const qs = await db.select({ id: assessmentQuestions.id }).from(assessmentQuestions).where(eq(assessmentQuestions.assessmentId, a.id)).orderBy(asc(assessmentQuestions.sortOrder), asc(assessmentQuestions.createdAt));
    const order = a.randomizeQuestions ? shuffle(qs.map((q) => q.id)) : qs.map((q) => q.id);
    const now = new Date();
    let deadline = a.timeLimitMinutes ? new Date(now.getTime() + a.timeLimitMinutes * 60_000) : null;
    if (a.availableUntil && (!deadline || a.availableUntil < deadline)) deadline = a.availableUntil;
    attemptId = await db.transaction(async (tx) => {
      // serialize per student+assessment so double clicks cannot create two attempts
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${me.student.id + a.id}))`);
      const [open] = await tx.select({ id: assessmentAttempts.id }).from(assessmentAttempts).where(and(eq(assessmentAttempts.assessmentId, a.id), eq(assessmentAttempts.studentId, me.student.id), eq(assessmentAttempts.status, "in_progress"))).limit(1);
      if (open) return open.id;
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(assessmentAttempts).where(and(eq(assessmentAttempts.assessmentId, a.id), eq(assessmentAttempts.studentId, me.student.id)));
      if (a.maxAttempts && n >= a.maxAttempts) return null;
      const [ins] = await tx.insert(assessmentAttempts).values({ assessmentId: a.id, studentId: me.student.id, attemptNo: n + 1, questionOrder: order, deadlineAt: deadline }).returning({ id: assessmentAttempts.id });
      return ins.id;
    });
    if (!attemptId) return { ok: false, message: "Kesempatan mengerjakan quiz sudah habis." };
    return { ok: true };
  });
  if (res.ok && attemptId) redirect(`/student/assessments/attempt/${attemptId}`);
  return res;
}

/** Autosave answers (no grading). Rejected after the deadline. */
export async function saveAnswersAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertPortalStudent();
    const id = String(fd.get("attemptId") ?? "");
    if (!isUuid(id)) return { ok: false, message: "Percobaan tidak ditemukan." };
    return db.transaction(async (tx) => {
      const at = await lockAttempt(tx, id, me.student.id);
      if (!at || at.status !== "in_progress") return { ok: false, message: "Quiz sudah dikumpulkan." };
      if (isPastDeadline(at)) {
        await finalizeAttemptTx(tx, at);
        return { ok: false, message: "Waktu habis. Jawaban terakhir sudah dikumpulkan otomatis.", data: { finished: true } };
      }
      await upsertAnswersFromForm(tx, at, fd);
      return { ok: true, message: "Jawaban tersimpan." };
    });
  });
}

/** Save final answers (if within the deadline + grace) and finalize. */
export async function submitAttemptAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let done: string | null = null;
  const res = await runAction(async () => {
    const me = await assertPortalStudent();
    const id = String(fd.get("attemptId") ?? "");
    if (!isUuid(id)) return { ok: false, message: "Percobaan tidak ditemukan." };
    const r = await db.transaction(async (tx) => {
      const at = await lockAttempt(tx, id, me.student.id);
      if (!at) return null;
      if (at.status === "in_progress" && !isPastDeadline(at)) await upsertAnswersFromForm(tx, at, fd);
      await finalizeAttemptTx(tx, at);
      return at;
    });
    if (!r) return { ok: false, message: "Percobaan tidak ditemukan." };
    await logActivity(me.student.id, "assessment_submitted", { userId: me.id });
    done = r.id;
    return { ok: true };
  });
  if (done) redirect(`/student/assessments/attempt/${done}`);
  return res;
}
