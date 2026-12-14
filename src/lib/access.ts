import "server-only";
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  assessments,
  assignments,
  classStudents,
  courses,
  learningResources,
  lessonClassAccess,
  lessons,
  modules,
  studentEnrollments,
} from "@/db/schema";

/**
 * STUDENT ACCESS RULES (single source of truth — always use these helpers, never re-implement):
 *  - Course: status 'published' AND student has an ACTIVE enrollment with the same programId
 *            AND (course.levelId IS NULL OR course.levelId = enrollment.levelId).
 *  - Lesson: its course is accessible, its module is 'published', the lesson is 'published'
 *            (or 'scheduled' with publishAt <= now), and if accessMode = 'classes' the student
 *            belongs to one of the lesson's classes.
 *  - Assignment / assessment: 'published' (assessment also 'closed' for reading results),
 *            course accessible, and classId IS NULL or student in that class.
 */

export type StudentAccess = {
  studentId: string;
  enrollments: { id: string; programId: string; levelId: string | null; classId: string | null }[];
  classIds: string[];
};

export async function getStudentAccess(studentId: string): Promise<StudentAccess> {
  const [enr, cls] = await Promise.all([
    db
      .select({ id: studentEnrollments.id, programId: studentEnrollments.programId, levelId: studentEnrollments.levelId, classId: studentEnrollments.classId })
      .from(studentEnrollments)
      .where(and(eq(studentEnrollments.studentId, studentId), eq(studentEnrollments.status, "active"))),
    db.select({ classId: classStudents.classId }).from(classStudents).where(eq(classStudents.studentId, studentId)),
  ]);
  const classIds = new Set(cls.map((c) => c.classId));
  for (const e of enr) if (e.classId) classIds.add(e.classId);
  return { studentId, enrollments: enr, classIds: [...classIds] };
}

export function courseAllowed(access: StudentAccess, course: { status: string; programId: string; levelId: string | null }) {
  if (course.status !== "published") return false;
  return access.enrollments.some((e) => e.programId === course.programId && (course.levelId === null || course.levelId === e.levelId));
}

export function lessonVisible(lesson: { status: string; publishAt: Date | null }, now = new Date()) {
  return lesson.status === "published" || (lesson.status === "scheduled" && !!lesson.publishAt && lesson.publishAt <= now);
}

/** SQL condition: lesson is visible to students now. */
export const lessonVisibleSql = () =>
  or(eq(lessons.status, "published"), and(eq(lessons.status, "scheduled"), sql`${lessons.publishAt} <= now()`));

/** Courses the student may open (published + matching active enrollment), ordered. */
export async function listAccessibleCourses(access: StudentAccess) {
  if (access.enrollments.length === 0) return [];
  const conds = access.enrollments.map((e) =>
    and(eq(courses.programId, e.programId), e.levelId ? or(isNull(courses.levelId), eq(courses.levelId, e.levelId)) : isNull(courses.levelId)),
  );
  return db
    .select()
    .from(courses)
    .where(and(eq(courses.status, "published"), or(...conds)))
    .orderBy(asc(courses.sortOrder), asc(courses.title));
}

export async function getAccessibleCourse(access: StudentAccess, courseId: string) {
  const [course] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
  return course && courseAllowed(access, course) ? course : null;
}

/** Lesson ids of a course visible to this student (respecting module status, schedule and class restrictions). */
export async function listVisibleLessonIds(access: StudentAccess, courseId: string): Promise<string[]> {
  const rows = await db
    .select({ id: lessons.id, accessMode: lessons.accessMode })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .where(and(eq(lessons.courseId, courseId), eq(modules.status, "published"), lessonVisibleSql()))
    .orderBy(asc(modules.sortOrder), asc(lessons.sortOrder));
  const restricted = rows.filter((r) => r.accessMode === "classes").map((r) => r.id);
  let allowedRestricted = new Set<string>();
  if (restricted.length && access.classIds.length) {
    const ok = await db
      .select({ lessonId: lessonClassAccess.lessonId })
      .from(lessonClassAccess)
      .where(and(inArray(lessonClassAccess.lessonId, restricted), inArray(lessonClassAccess.classId, access.classIds)));
    allowedRestricted = new Set(ok.map((o) => o.lessonId));
  }
  return rows.filter((r) => r.accessMode === "course" || allowedRestricted.has(r.id)).map((r) => r.id);
}

/** Returns the lesson (+ module + course) if the student may open it, else null. */
export async function getAccessibleLesson(access: StudentAccess, lessonId: string) {
  const [row] = await db
    .select({ lesson: lessons, module: modules, course: courses })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!row) return null;
  if (!courseAllowed(access, row.course) || row.module.status !== "published" || !lessonVisible(row.lesson)) return null;
  if (row.lesson.accessMode === "classes") {
    if (!access.classIds.length) return null;
    const ok = await db
      .select({ l: lessonClassAccess.lessonId })
      .from(lessonClassAccess)
      .where(and(eq(lessonClassAccess.lessonId, lessonId), inArray(lessonClassAccess.classId, access.classIds)))
      .limit(1);
    if (!ok.length) return null;
  }
  return row;
}

export async function getAccessibleAssignment(access: StudentAccess, assignmentId: string) {
  const [row] = await db
    .select({ assignment: assignments, course: courses })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!row) return null;
  if (!["published", "closed"].includes(row.assignment.status)) return null;
  if (!courseAllowed(access, row.course)) return null;
  if (row.assignment.classId && !access.classIds.includes(row.assignment.classId)) return null;
  return row;
}

/** All assignments visible to the student (published/closed, accessible course, class match). */
export async function listAccessibleAssignments(access: StudentAccess) {
  const cs = await listAccessibleCourses(access);
  if (!cs.length) return [];
  const rows = await db
    .select({ assignment: assignments, courseTitle: courses.title })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .where(and(inArray(assignments.courseId, cs.map((c) => c.id)), inArray(assignments.status, ["published", "closed"])));
  return rows.filter((r) => !r.assignment.classId || access.classIds.includes(r.assignment.classId));
}

export async function getAccessibleAssessment(access: StudentAccess, assessmentId: string) {
  const [row] = await db
    .select({ assessment: assessments, course: courses })
    .from(assessments)
    .innerJoin(courses, eq(courses.id, assessments.courseId))
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!row) return null;
  if (!["published", "closed"].includes(row.assessment.status)) return null;
  if (!courseAllowed(access, row.course)) return null;
  if (row.assessment.classId && !access.classIds.includes(row.assessment.classId)) return null;
  return row;
}

export async function listAccessibleAssessments(access: StudentAccess) {
  const cs = await listAccessibleCourses(access);
  if (!cs.length) return [];
  const rows = await db
    .select({ assessment: assessments, courseTitle: courses.title })
    .from(assessments)
    .innerJoin(courses, eq(courses.id, assessments.courseId))
    .where(and(inArray(assessments.courseId, cs.map((c) => c.id)), inArray(assessments.status, ["published", "closed"])));
  return rows.filter((r) => !r.assessment.classId || access.classIds.includes(r.assessment.classId));
}

/** Can the student read a private media asset? Returns { allowed, allowDownload }. */
export async function studentAssetPermission(
  access: StudentAccess,
  userId: string,
  asset: { id: string; uploadedById: string | null },
): Promise<{ allowed: boolean; allowDownload: boolean }> {
  if (asset.uploadedById === userId) return { allowed: true, allowDownload: true };
  // used as a learning resource in a lesson the student can open
  const res = await db
    .select({ lessonId: learningResources.lessonId, allowDownload: learningResources.allowDownload })
    .from(learningResources)
    .where(eq(learningResources.assetId, asset.id));
  let allowed = false;
  let allowDownload = false;
  for (const r of res) {
    if (await getAccessibleLesson(access, r.lessonId)) {
      allowed = true;
      allowDownload ||= r.allowDownload;
    }
  }
  if (allowDownload) return { allowed, allowDownload };
  // attachment of an accessible assignment (worksheet) → downloadable
  const att = await db.select({ id: assignments.id }).from(assignments).where(eq(assignments.attachmentAssetId, asset.id));
  for (const a of att) {
    if (await getAccessibleAssignment(access, a.id)) return { allowed: true, allowDownload: true };
  }
  return { allowed, allowDownload };
}
