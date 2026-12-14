import "server-only";
import { and, eq, isNotNull, isNull, or } from "drizzle-orm";
import type { Tx } from "@/db";
import { grades, notifications, studentEnrollments, students } from "@/db/schema";

/**
 * Upsert the gradebook row of an assignment/assessment for a student
 * (unique: studentId + sourceType + sourceId). Returns the previous row (for audit old/new values).
 */
export async function upsertSourceGrade(
  tx: Tx,
  v: {
    studentId: string;
    sourceType: "assignment" | "assessment";
    sourceId: string;
    courseId: string | null;
    classId: string | null;
    title: string;
    score: number;
    maxScore: number;
    feedback: string | null;
    gradedById: string;
  },
) {
  const [old] = await tx
    .select()
    .from(grades)
    .where(and(eq(grades.studentId, v.studentId), eq(grades.sourceType, v.sourceType), eq(grades.sourceId, v.sourceId)))
    .limit(1);
  const [grade] = await tx
    .insert(grades)
    .values(v)
    .onConflictDoUpdate({
      target: [grades.studentId, grades.sourceType, grades.sourceId],
      set: {
        title: v.title,
        score: v.score,
        maxScore: v.maxScore,
        feedback: v.feedback,
        courseId: v.courseId,
        classId: v.classId,
        gradedById: v.gradedById,
        updatedAt: new Date(),
      },
    })
    .returning();
  return { old: old ?? null, grade };
}

/** The student's class for a course (explicit class wins; else the class of the matching active enrollment). */
export async function resolveStudentClass(
  tx: Tx,
  studentId: string,
  course: { programId: string; levelId: string | null },
  preferredClassId: string | null,
): Promise<string | null> {
  if (preferredClassId) return preferredClassId;
  const [e] = await tx
    .select({ classId: studentEnrollments.classId })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.studentId, studentId),
        eq(studentEnrollments.status, "active"),
        eq(studentEnrollments.programId, course.programId),
        isNotNull(studentEnrollments.classId),
        course.levelId ? or(eq(studentEnrollments.levelId, course.levelId), isNull(studentEnrollments.levelId)) : undefined,
      ),
    )
    .limit(1);
  return e?.classId ?? null;
}

/** In-app notification for a student (skipped when the account is not activated yet). */
export async function notifyStudent(tx: Tx, studentId: string, n: { title: string; body?: string; link?: string }): Promise<boolean> {
  const [s] = await tx.select({ userId: students.userId }).from(students).where(eq(students.id, studentId)).limit(1);
  if (!s?.userId) return false;
  await tx.insert(notifications).values({ userId: s.userId, title: n.title.slice(0, 200), body: n.body?.slice(0, 500), link: n.link });
  return true;
}
