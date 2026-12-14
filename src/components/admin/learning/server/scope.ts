import "server-only";
import { and, eq, inArray, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { classes, classStudents, courses, studentEnrollments, students } from "@/db/schema";
import { getClassScope, type SessionUser } from "@/lib/auth/session";

/**
 * Data scope for the learning admin area.
 *  - Users with `scope.all_classes` → everything.
 *  - Others (tutors) → only their classes (tutor_assignments). "Students in scope" = class roster
 *    (class_students) ∪ ACTIVE enrollments pointing at one of those classes (same membership notion as
 *    `getStudentAccess` in src/lib/access.ts). Courses in scope = courses of the programs/levels of those classes.
 */
export type ScopeClass = { id: string; name: string; programId: string; levelId: string | null };
export type LearningScope = { all: true } | { all: false; classIds: string[]; classes: ScopeClass[] };

export async function getLearningScope(me: SessionUser): Promise<LearningScope> {
  const scope = await getClassScope(me);
  if (scope.all) return { all: true };
  const cls = scope.classIds.length
    ? await db
        .select({ id: classes.id, name: classes.name, programId: classes.programId, levelId: classes.levelId })
        .from(classes)
        .where(inArray(classes.id, scope.classIds))
    : [];
  return { all: false, classIds: cls.map((c) => c.id), classes: cls };
}

type ProgLevel = { programId: string; levelId: string | null };

/** A class belongs to a course when the programs match and the levels are compatible
 *  (a course without level spans the whole program; a class without level likewise). */
export function classMatchesCourse(cls: ProgLevel, course: ProgLevel): boolean {
  return cls.programId === course.programId && (course.levelId === null || cls.levelId === null || cls.levelId === course.levelId);
}

export function courseInScope(scope: LearningScope, course: ProgLevel): boolean {
  return scope.all || scope.classes.some((c) => classMatchesCourse(c, course));
}

/** Assignment / assessment manageable by the user: course of one of their classes and, if class-restricted, their class. */
export function workInScope(scope: LearningScope, course: ProgLevel, classId: string | null): boolean {
  if (scope.all) return true;
  if (!courseInScope(scope, course)) return false;
  return !classId || scope.classIds.includes(classId);
}

/** SQL filter on the `courses` table (undefined = unrestricted). */
export function coursesScopeSql(scope: LearningScope): SQL | undefined {
  if (scope.all) return undefined;
  if (!scope.classes.length) return sql`false`;
  return or(
    ...scope.classes.map((c) =>
      c.levelId ? and(eq(courses.programId, c.programId), or(isNull(courses.levelId), eq(courses.levelId, c.levelId))) : eq(courses.programId, c.programId),
    ),
  );
}

/** SQL filter for assignments/assessments lists (query must join `courses`). */
export function workScopeSql(scope: LearningScope, classCol: AnyPgColumn): SQL | undefined {
  if (scope.all) return undefined;
  if (!scope.classIds.length) return sql`false`;
  return and(coursesScopeSql(scope), or(isNull(classCol), inArray(classCol, scope.classIds)));
}

/** SQL filter "this student id column belongs to a student in my classes". */
export function studentsScopeSql(scope: LearningScope, col: AnyPgColumn): SQL | undefined {
  if (scope.all) return undefined;
  if (!scope.classIds.length) return sql`false`;
  return or(
    inArray(col, db.select({ id: classStudents.studentId }).from(classStudents).where(inArray(classStudents.classId, scope.classIds))),
    inArray(
      col,
      db
        .select({ id: studentEnrollments.studentId })
        .from(studentEnrollments)
        .where(and(inArray(studentEnrollments.classId, scope.classIds), eq(studentEnrollments.status, "active"))),
    ),
  );
}

export async function studentInScope(scope: LearningScope, studentId: string): Promise<boolean> {
  if (scope.all) return true;
  if (!scope.classIds.length) return false;
  const [a] = await db
    .select({ id: classStudents.studentId })
    .from(classStudents)
    .where(and(eq(classStudents.studentId, studentId), inArray(classStudents.classId, scope.classIds)))
    .limit(1);
  if (a) return true;
  const [b] = await db
    .select({ id: studentEnrollments.id })
    .from(studentEnrollments)
    .where(and(eq(studentEnrollments.studentId, studentId), inArray(studentEnrollments.classId, scope.classIds), eq(studentEnrollments.status, "active")))
    .limit(1);
  return !!b;
}

/** Scope-filtered SQL on the `classes` table. */
export function classesScopeSql(scope: LearningScope): SQL | undefined {
  if (scope.all) return undefined;
  return scope.classIds.length ? inArray(classes.id, scope.classIds) : sql`false`;
}

/* ----------------------------------------------------------- enrolled students ---- */

export type EnrolledStudent = {
  id: string;
  fullName: string;
  studentCode: string;
  userId: string | null;
  enrollments: { programId: string; levelId: string | null; classId: string | null }[];
  classIds: Set<string>;
};

/**
 * Students (not archived/inactive) with an ACTIVE enrollment in one of `programIds`, restricted to the scope,
 * with their class memberships (roster ∪ enrollment class) — mirrors getStudentAccess() in bulk.
 */
export async function loadEnrolledStudents(programIds: string[], scope: LearningScope): Promise<Map<string, EnrolledStudent>> {
  const map = new Map<string, EnrolledStudent>();
  if (!programIds.length) return map;
  const rows = await db
    .select({
      id: students.id,
      fullName: students.fullName,
      studentCode: students.studentCode,
      userId: students.userId,
      programId: studentEnrollments.programId,
      levelId: studentEnrollments.levelId,
      classId: studentEnrollments.classId,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        inArray(studentEnrollments.programId, [...new Set(programIds)]),
        eq(studentEnrollments.status, "active"),
        notInArray(students.status, ["archived", "inactive"]),
        studentsScopeSql(scope, students.id),
      ),
    );
  for (const r of rows) {
    let s = map.get(r.id);
    if (!s) {
      s = { id: r.id, fullName: r.fullName, studentCode: r.studentCode, userId: r.userId, enrollments: [], classIds: new Set() };
      map.set(r.id, s);
    }
    s.enrollments.push({ programId: r.programId, levelId: r.levelId, classId: r.classId });
    if (r.classId) s.classIds.add(r.classId);
  }
  const ids = [...map.keys()];
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const cs = await db.select({ studentId: classStudents.studentId, classId: classStudents.classId }).from(classStudents).where(inArray(classStudents.studentId, chunk));
    for (const c of cs) map.get(c.studentId)?.classIds.add(c.classId);
  }
  return map;
}

/** Same rule as courseAllowed() in src/lib/access.ts minus the "published" check. */
export function enrolledInCourse(s: EnrolledStudent, course: ProgLevel): boolean {
  return s.enrollments.some((e) => e.programId === course.programId && (course.levelId === null || course.levelId === e.levelId));
}
