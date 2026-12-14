import "server-only";
import { and, count, eq, inArray, isNotNull } from "drizzle-orm";
import type { Tx } from "@/db";
import { classes, classStudents, studentEnrollments } from "@/db/schema";
import { ActionError } from "../../students/_lib/helpers";

/** Enrollment statuses that occupy a seat on the class roster. */
export const ROSTER_STATUSES = ["active", "suspended"] as const;

/**
 * Lock the class row (serialises concurrent seat reservations) and make sure the student
 * has / can get a seat. Students already on the roster don't need a new seat.
 */
export async function reserveSeat(tx: Tx, classId: string, studentId: string) {
  const [c] = await tx.select().from(classes).where(eq(classes.id, classId)).for("update");
  if (!c) throw new ActionError("Kelas tidak ditemukan.");
  const [already] = await tx
    .select({ s: classStudents.studentId })
    .from(classStudents)
    .where(and(eq(classStudents.classId, classId), eq(classStudents.studentId, studentId)))
    .limit(1);
  if (already) return c;
  const [{ n }] = await tx.select({ n: count() }).from(classStudents).where(eq(classStudents.classId, classId));
  if (n >= c.capacity) throw new ActionError(`Kelas "${c.name}" sudah penuh (${n}/${c.capacity} siswa).`);
  return c;
}

/** Make class_students mirror the classId of the student's active/suspended enrollments. */
export async function syncStudentClasses(tx: Tx, studentId: string) {
  const want = await tx
    .selectDistinct({ classId: studentEnrollments.classId })
    .from(studentEnrollments)
    .where(
      and(eq(studentEnrollments.studentId, studentId), isNotNull(studentEnrollments.classId), inArray(studentEnrollments.status, [...ROSTER_STATUSES])),
    );
  const wantIds = new Set(want.map((w) => w.classId as string));
  const have = await tx.select({ classId: classStudents.classId }).from(classStudents).where(eq(classStudents.studentId, studentId));
  const haveIds = new Set(have.map((h) => h.classId));
  const toAdd = [...wantIds].filter((id) => !haveIds.has(id));
  const toRemove = [...haveIds].filter((id) => !wantIds.has(id));
  if (toAdd.length) await tx.insert(classStudents).values(toAdd.map((classId) => ({ classId, studentId }))).onConflictDoNothing();
  if (toRemove.length) await tx.delete(classStudents).where(and(eq(classStudents.studentId, studentId), inArray(classStudents.classId, toRemove)));
  return { added: toAdd, removed: toRemove };
}
