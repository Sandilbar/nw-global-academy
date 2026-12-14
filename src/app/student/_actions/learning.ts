"use server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignmentSubmissions, lessonProgress, mediaAssets } from "@/db/schema";
import { getAccessibleAssignment, getAccessibleLesson, getStudentAccess } from "@/lib/access";
import { type ActionState, parseForm, runAction, zUuid } from "@/lib/actions";
import { logActivity } from "@/lib/audit";
import { safeUrl } from "@/lib/sanitize";
import { assertPortalStudent } from "../_lib/guard";
import { assignmentState } from "../_lib/queries";

const completionSchema = z.object({ lessonId: zUuid(), completed: z.enum(["0", "1"]) });

/** Mark a lesson as complete / not complete (idempotent). */
export async function setLessonCompletionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertPortalStudent();
    const parsed = parseForm(completionSchema, fd);
    if (parsed.error) return parsed.error;
    const access = await getStudentAccess(me.student.id);
    const row = await getAccessibleLesson(access, parsed.data.lessonId);
    if (!row) return { ok: false, message: "Materi tidak ditemukan." };
    const now = new Date();
    const studentId = me.student.id;
    if (parsed.data.completed === "1") {
      const [before] = await db
        .select({ status: lessonProgress.status })
        .from(lessonProgress)
        .where(and(eq(lessonProgress.studentId, studentId), eq(lessonProgress.lessonId, row.lesson.id)))
        .limit(1);
      await db
        .insert(lessonProgress)
        .values({ studentId, lessonId: row.lesson.id, status: "completed", completedAt: now, firstViewedAt: now, lastViewedAt: now })
        .onConflictDoUpdate({
          target: [lessonProgress.studentId, lessonProgress.lessonId],
          set: { status: "completed", completedAt: sql`coalesce(${lessonProgress.completedAt}, now())`, lastViewedAt: now },
        });
      if (before?.status !== "completed") {
        await logActivity(studentId, "lesson_completed", { userId: me.id, entityType: "lesson", entityId: row.lesson.id, description: row.lesson.title });
      }
      return { ok: true, message: "Hebat! Materi ditandai selesai." };
    }
    await db
      .update(lessonProgress)
      .set({ status: "in_progress", completedAt: null })
      .where(and(eq(lessonProgress.studentId, studentId), eq(lessonProgress.lessonId, row.lesson.id)));
    return { ok: true, message: "Tanda selesai dibatalkan." };
  });
}

const submitSchema = z.object({
  assignmentId: zUuid(),
  textAnswer: z.string().max(20000, "Jawaban maksimal 20.000 karakter.").optional(),
  linkUrl: z.string().trim().max(1000).optional(),
  fileAssetId: z.union([z.literal(""), z.string().uuid()]).optional(),
});

/** Submit / resubmit an assignment. One row per (assignment, student); attempt+1 on resubmission. */
export async function submitAssignmentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertPortalStudent();
    const parsed = parseForm(submitSchema, fd);
    if (parsed.error) return parsed.error;
    const studentId = me.student.id;
    const access = await getStudentAccess(studentId);
    const row = await getAccessibleAssignment(access, parsed.data.assignmentId);
    if (!row) return { ok: false, message: "Tugas tidak ditemukan." };
    const a = row.assignment;

    const [existing] = await db
      .select()
      .from(assignmentSubmissions)
      .where(and(eq(assignmentSubmissions.assignmentId, a.id), eq(assignmentSubmissions.studentId, studentId)))
      .limit(1);
    const st = assignmentState(a, existing ?? null);
    if (st.closed) return { ok: false, message: "Tugas ini sudah ditutup." };
    if (!st.canSubmit) {
      if (st.deadlinePassed && !a.allowLate) return { ok: false, message: "Batas waktu pengumpulan sudah lewat." };
      return { ok: false, message: "Tugas ini sudah dinilai dan tidak dapat dikumpulkan ulang." };
    }

    const types = new Set(a.submissionTypes);
    const text = types.has("text") && parsed.data.textAnswer?.trim() ? parsed.data.textAnswer : null;
    let link: string | null = null;
    if (types.has("link") && parsed.data.linkUrl) {
      link = safeUrl(parsed.data.linkUrl);
      if (!link) return { ok: false, message: "Tautan tidak valid.", fieldErrors: { linkUrl: "Gunakan tautan yang diawali http:// atau https://" } };
    }
    let fileAssetId: string | null = null;
    if ((types.has("file") || types.has("image")) && parsed.data.fileAssetId) {
      const [asset] = await db
        .select({ id: mediaAssets.id, category: mediaAssets.category })
        .from(mediaAssets)
        .where(and(eq(mediaAssets.id, parsed.data.fileAssetId), eq(mediaAssets.uploadedById, me.id), eq(mediaAssets.purpose, "submission")))
        .limit(1);
      if (!asset) return { ok: false, message: "File tidak valid. Silakan unggah ulang.", fieldErrors: { fileAssetId: "File tidak valid. Silakan unggah ulang." } };
      if (!types.has("file") && asset.category !== "image") {
        return { ok: false, message: "Tugas ini hanya menerima gambar.", fieldErrors: { fileAssetId: "Unggah file gambar (JPG/PNG/WEBP)." } };
      }
      fileAssetId = asset.id;
    }
    if (!text && !link && !fileAssetId) return { ok: false, message: "Isi jawaban atau unggah file terlebih dahulu." };

    const now = new Date();
    await db
      .insert(assignmentSubmissions)
      .values({ assignmentId: a.id, studentId, status: "submitted", textAnswer: text, linkUrl: link, fileAssetId, attempt: 1, submittedAt: now })
      .onConflictDoUpdate({
        target: [assignmentSubmissions.assignmentId, assignmentSubmissions.studentId],
        set: {
          status: "submitted",
          textAnswer: text,
          linkUrl: link,
          fileAssetId,
          attempt: sql`${assignmentSubmissions.attempt} + 1`,
          submittedAt: now,
          reviewedAt: null,
          reviewedById: null,
          updatedAt: now,
        },
      });
    await logActivity(studentId, "assignment_submitted", { userId: me.id, entityType: "assignment", entityId: a.id, description: a.title });
    return { ok: true, message: existing ? "Tugas berhasil dikirim ulang." : "Tugas berhasil dikumpulkan. Kerja bagus!" };
  });
}
