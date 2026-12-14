"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { grades } from "@/db/schema";
import { type ActionState, parseForm, runAction, zOptional, zOptUuid, zRequired, zUuid } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { getLearningScope, studentInScope } from "@/components/admin/learning/server/scope";
import { notifyStudent } from "@/components/admin/learning/server/grading";

const schema = z.object({ studentId: zUuid(), classId: zOptUuid(), title: zRequired(200, "Judul wajib diisi."), score: z.coerce.number().min(0).max(10000), maxScore: z.coerce.number().min(1).max(10000), feedback: zOptional(3000) });

export async function addManualGradeAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("grades.manage");
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    if (v.score > v.maxScore) return { ok: false, fieldErrors: { score: "Melebihi nilai maksimal." }, message: "Nilai melebihi maksimal." };
    const scope = await getLearningScope(me);
    if (!(await studentInScope(scope, v.studentId))) return { ok: false, message: "Siswa tidak ditemukan." };
    if (!scope.all && v.classId && !scope.classIds.includes(v.classId)) return { ok: false, message: "Kelas bukan milik Anda." };
    await db.transaction(async (tx) => {
      await tx.insert(grades).values({ ...v, sourceType: "manual", gradedById: me.id });
      await notifyStudent(tx, v.studentId, { title: `Nilai baru: ${v.title}`, link: "/student/progress" });
    });
    await audit(me, "grade.create", { entityType: "student", entityId: v.studentId, summary: `${v.title}: ${v.score}/${v.maxScore}` });
    return { ok: true, message: "Nilai ditambahkan." };
  });
}

export async function deleteManualGradeAction(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("grades.manage");
    const [g] = await db.select().from(grades).where(and(eq(grades.id, id), eq(grades.sourceType, "manual"))).limit(1);
    if (!g || !(await studentInScope(await getLearningScope(me), g.studentId))) return { ok: false, message: "Nilai tidak ditemukan." };
    await db.delete(grades).where(eq(grades.id, id));
    await audit(me, "grade.delete", { entityType: "student", entityId: g.studentId, summary: g.title });
    return { ok: true, message: "Nilai dihapus." };
  });
}
