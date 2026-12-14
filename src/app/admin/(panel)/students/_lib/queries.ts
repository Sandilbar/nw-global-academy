import "server-only";
import { and, asc, desc, eq, exists, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { accessTokens, classes, classStudents, guardians, levels, programs, studentEnrollments, students, users } from "@/db/schema";
import type { ClassScope } from "@/lib/auth/session";
import { escapeLike, isUuid } from "./helpers";
import { studentScopeWhere } from "./scope";

export type StudentFilters = { q: string; status: string; account: string; program: string; level: string; class: string; sort: string };

export const STUDENT_SORTS: Record<string, string> = {
  name_asc: "Nama A–Z",
  name_desc: "Nama Z–A",
  newest: "Terbaru",
  oldest: "Terlama",
  code_asc: "Kode siswa ↑",
  code_desc: "Kode siswa ↓",
};

export function readStudentFilters(get: (k: string) => string): StudentFilters {
  return {
    q: get("q").trim().slice(0, 100),
    status: get("status"),
    account: get("account"),
    program: isUuid(get("program")) ? get("program") : "",
    level: isUuid(get("level")) ? get("level") : "",
    class: isUuid(get("class")) ? get("class") : "",
    sort: get("sort") in STUDENT_SORTS ? get("sort") : "newest",
  };
}

export function studentWhere(f: StudentFilters, scope: ClassScope): SQL | undefined {
  const conds: (SQL | undefined)[] = [studentScopeWhere(scope)];
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    conds.push(
      or(
        ilike(students.fullName, like),
        ilike(students.nickname, like),
        ilike(students.studentCode, like),
        ilike(students.email, like),
        ilike(students.phone, like),
        exists(
          db
            .select({ x: sql`1` })
            .from(guardians)
            .where(and(eq(guardians.studentId, students.id), or(ilike(guardians.name, like), ilike(guardians.phone, like)))),
        ),
      ),
    );
  }
  if (f.status === "all") {
    // everything
  } else if (["active", "inactive", "graduated", "archived"].includes(f.status)) conds.push(eq(students.status, f.status as "active"));
  else conds.push(ne(students.status, "archived"));

  if (f.account === "activated") conds.push(isNotNull(students.userId));
  else if (f.account === "not_activated") conds.push(isNull(students.userId));
  else if (f.account === "disabled")
    conds.push(inArray(students.userId, db.select({ id: users.id }).from(users).where(eq(users.status, "inactive"))));

  if (f.program || f.level) {
    conds.push(
      exists(
        db
          .select({ x: sql`1` })
          .from(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.studentId, students.id),
              f.program ? eq(studentEnrollments.programId, f.program) : undefined,
              f.level ? eq(studentEnrollments.levelId, f.level) : undefined,
            ),
          ),
      ),
    );
  }
  if (f.class) {
    conds.push(
      or(
        inArray(students.id, db.select({ id: classStudents.studentId }).from(classStudents).where(eq(classStudents.classId, f.class))),
        inArray(students.id, db.select({ id: studentEnrollments.studentId }).from(studentEnrollments).where(eq(studentEnrollments.classId, f.class))),
      ),
    );
  }
  return and(...conds);
}

export function studentOrder(sort: string): SQL[] {
  switch (sort) {
    case "name_asc":
      return [asc(students.fullName)];
    case "name_desc":
      return [desc(students.fullName)];
    case "oldest":
      return [asc(students.createdAt)];
    case "code_asc":
      return [asc(students.studentCode)];
    case "code_desc":
      return [desc(students.studentCode)];
    default:
      return [desc(students.createdAt)];
  }
}

export const studentListColumns = {
  id: students.id,
  studentCode: students.studentCode,
  fullName: students.fullName,
  nickname: students.nickname,
  email: students.email,
  phone: students.phone,
  birthDate: students.birthDate,
  school: students.school,
  photoUrl: students.photoUrl,
  status: students.status,
  enrollmentDate: students.enrollmentDate,
  createdAt: students.createdAt,
  userId: students.userId,
  userStatus: users.status,
  lastLoginAt: users.lastLoginAt,
};

/** Active/suspended enrollments (program · level · class) for a set of students. */
export async function enrollmentSummaries(ids: string[]) {
  if (!ids.length) return new Map<string, { program: string; level: string | null; className: string | null; status: string }[]>();
  const rows = await db
    .select({
      studentId: studentEnrollments.studentId,
      program: programs.name,
      level: levels.name,
      className: classes.name,
      status: studentEnrollments.status,
    })
    .from(studentEnrollments)
    .innerJoin(programs, eq(programs.id, studentEnrollments.programId))
    .leftJoin(levels, eq(levels.id, studentEnrollments.levelId))
    .leftJoin(classes, eq(classes.id, studentEnrollments.classId))
    .where(and(inArray(studentEnrollments.studentId, ids), inArray(studentEnrollments.status, ["active", "suspended"])))
    .orderBy(asc(studentEnrollments.createdAt));
  const map = new Map<string, { program: string; level: string | null; className: string | null; status: string }[]>();
  for (const r of rows) {
    const list = map.get(r.studentId) ?? [];
    list.push(r);
    map.set(r.studentId, list);
  }
  return map;
}

/** Students (of the given ids) that hold an active, unexpired token. */
export async function studentsWithActiveToken(ids: string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db
    .selectDistinct({ id: accessTokens.studentId })
    .from(accessTokens)
    .where(
      and(
        inArray(accessTokens.studentId, ids),
        eq(accessTokens.status, "active"),
        or(isNull(accessTokens.expiresAt), sql`${accessTokens.expiresAt} > now()`),
      ),
    );
  return new Set(rows.map((r) => r.id));
}

export async function primaryGuardians(ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; phone: string | null; relationship: string | null }>();
  const rows = await db
    .select({ studentId: guardians.studentId, name: guardians.name, phone: guardians.phone, relationship: guardians.relationship, isPrimary: guardians.isPrimary })
    .from(guardians)
    .where(inArray(guardians.studentId, ids))
    .orderBy(desc(guardians.isPrimary), asc(guardians.createdAt));
  const map = new Map<string, { name: string; phone: string | null; relationship: string | null }>();
  for (const r of rows) if (!map.has(r.studentId)) map.set(r.studentId, r);
  return map;
}
