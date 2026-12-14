import "server-only";
import { and, asc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { classes, classStudents, levels, programs, studentEnrollments, students } from "@/db/schema";
import type { ClassScope } from "@/lib/auth/session";
import type { ClassOption, LevelOption, ProgramOption } from "@/components/admin/academic/academic-selects";

/** SQL condition: student visible in this scope (class roster OR enrollment class). undefined = everything. */
export function studentScopeWhere(scope: ClassScope): SQL | undefined {
  if (scope.all) return undefined;
  if (!scope.classIds.length) return sql`false`;
  return or(
    inArray(students.id, db.select({ id: classStudents.studentId }).from(classStudents).where(inArray(classStudents.classId, scope.classIds))),
    inArray(students.id, db.select({ id: studentEnrollments.studentId }).from(studentEnrollments).where(inArray(studentEnrollments.classId, scope.classIds))),
  );
}

export function classScopeWhere(scope: ClassScope): SQL | undefined {
  if (scope.all) return undefined;
  return inArray(classes.id, scope.classIds);
}

export async function isStudentInScope(scope: ClassScope, studentId: string): Promise<boolean> {
  if (scope.all) return true;
  const [row] = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.id, studentId), studentScopeWhere(scope)))
    .limit(1);
  return !!row;
}

export const canSeeClass = (scope: ClassScope, classId: string) => scope.all || scope.classIds.includes(classId);

/** Programs, levels and classes (with roster counts) for selects. Classes are scoped. */
export async function getAcademicOptions(scope?: ClassScope): Promise<{ programs: ProgramOption[]; levels: LevelOption[]; classes: ClassOption[] }> {
  const [p, l, c] = await Promise.all([
    db.select({ id: programs.id, name: programs.name }).from(programs).orderBy(asc(programs.sortOrder), asc(programs.name)),
    db.select({ id: levels.id, programId: levels.programId, name: levels.name }).from(levels).orderBy(asc(levels.sortOrder), asc(levels.name)),
    db
      .select({
        id: classes.id,
        programId: classes.programId,
        levelId: classes.levelId,
        name: classes.name,
        batch: classes.batch,
        capacity: classes.capacity,
        status: classes.status,
        enrolled: sql<number>`(select count(*)::int from class_students cs where cs.class_id = ${classes.id})`,
      })
      .from(classes)
      .where(scope ? classScopeWhere(scope) : undefined)
      .orderBy(asc(classes.name)),
  ]);
  return { programs: p, levels: l, classes: c.map((x) => ({ ...x, enrolled: Number(x.enrolled) })) };
}
