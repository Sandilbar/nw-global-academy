import "server-only";
import { asc, count, eq, inArray } from "drizzle-orm";
import type { Tx } from "@/db";
import { db } from "@/db";
import {
  assessmentAttempts,
  assessments,
  assignmentSubmissions,
  assignments,
  learningResources,
  lessonClassAccess,
  lessonProgress,
  lessons,
} from "@/db/schema";

type LessonRow = typeof lessons.$inferSelect;

/** Copy one lesson (+ its resource rows and class restrictions; files are shared, not duplicated). */
export async function copyLesson(
  tx: Tx,
  src: LessonRow,
  target: { moduleId: string; courseId: string; title?: string; status?: LessonRow["status"]; sortOrder?: number },
): Promise<string> {
  const [nl] = await tx
    .insert(lessons)
    .values({
      moduleId: target.moduleId,
      courseId: target.courseId,
      title: (target.title ?? src.title).slice(0, 200),
      description: src.description,
      objectives: src.objectives,
      content: src.content,
      durationMinutes: src.durationMinutes,
      sortOrder: target.sortOrder ?? src.sortOrder,
      status: target.status ?? src.status,
      publishAt: (target.status ?? src.status) === "scheduled" ? src.publishAt : null,
      accessMode: src.accessMode,
    })
    .returning({ id: lessons.id });
  const res = await tx.select().from(learningResources).where(eq(learningResources.lessonId, src.id)).orderBy(asc(learningResources.sortOrder));
  if (res.length) {
    await tx.insert(learningResources).values(
      res.map((r) => ({
        lessonId: nl.id,
        type: r.type,
        title: r.title,
        description: r.description,
        assetId: r.assetId,
        url: r.url,
        allowDownload: r.allowDownload,
        sortOrder: r.sortOrder,
      })),
    );
  }
  const acc = await tx.select().from(lessonClassAccess).where(eq(lessonClassAccess.lessonId, src.id));
  if (acc.length) await tx.insert(lessonClassAccess).values(acc.map((a) => ({ lessonId: nl.id, classId: a.classId })));
  return nl.id;
}

/** Copy all lessons of a module into another module (keeps order & statuses). Returns the number copied. */
export async function copyModuleLessons(tx: Tx, fromModuleId: string, toModuleId: string, toCourseId: string): Promise<number> {
  const ls = await tx.select().from(lessons).where(eq(lessons.moduleId, fromModuleId)).orderBy(asc(lessons.sortOrder), asc(lessons.createdAt));
  for (const [i, l] of ls.entries()) await copyLesson(tx, l, { moduleId: toModuleId, courseId: toCourseId, sortOrder: i });
  return ls.length;
}

/** Student data that would be destroyed by deleting these lessons (progress rows). */
export async function lessonProgressCount(lessonIds: string[]): Promise<number> {
  if (!lessonIds.length) return 0;
  const [r] = await db.select({ n: count() }).from(lessonProgress).where(inArray(lessonProgress.lessonId, lessonIds));
  return Number(r?.n ?? 0);
}

/** Student data attached to a course: lesson progress, assignment submissions, assessment attempts. */
export async function courseStudentDataCount(courseId: string): Promise<{ progress: number; submissions: number; attempts: number }> {
  const [[p], [s], [a]] = await Promise.all([
    db.select({ n: count() }).from(lessonProgress).innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId)).where(eq(lessons.courseId, courseId)),
    db.select({ n: count() }).from(assignmentSubmissions).innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId)).where(eq(assignments.courseId, courseId)),
    db.select({ n: count() }).from(assessmentAttempts).innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId)).where(eq(assessments.courseId, courseId)),
  ]);
  return { progress: Number(p?.n ?? 0), submissions: Number(s?.n ?? 0), attempts: Number(a?.n ?? 0) };
}
