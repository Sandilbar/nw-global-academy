"use server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { classStudents, classes, levels, studentEnrollments, tutorAssignments } from "@/db/schema";
import { type ActionState, parseForm, zDate, zInt, zOptional, zOptUuid, zRequired, zUuid } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { ActionError, act, isUuid } from "../students/_lib/helpers";

const schema = z.object({
  name: zRequired(120, "Nama kelas wajib diisi."),
  programId: zUuid(),
  levelId: zOptUuid(),
  batch: zOptional(80),
  capacity: zInt(1, 100),
  startDate: zDate(),
  endDate: zDate(),
  scheduleNote: zOptional(300),
  location: zOptional(300),
  status: z.enum(["planned", "active", "completed", "cancelled"]),
  tutors: z.string().optional(),
});

export async function saveClassAction(id: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("academics.manage");
    if (id && !isUuid(id)) throw new ActionError("Kelas tidak ditemukan.");
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const { tutors: rawTutors, ...v } = parsed.data;
    if (v.levelId) {
      const [l] = await db.select({ p: levels.programId }).from(levels).where(eq(levels.id, v.levelId)).limit(1);
      if (l?.p !== v.programId) throw new ActionError("Level tidak sesuai program.");
    }
    let tutorList: { tutorId: string; role: "lead" | "assistant" }[] = [];
    try { tutorList = JSON.parse(rawTutors || "[]"); } catch { throw new ActionError("Data tutor tidak valid."); }
    tutorList = tutorList.filter((t) => isUuid(t.tutorId) && (t.role === "lead" || t.role === "assistant")).slice(0, 10);
    const savedId = await db.transaction(async (tx) => {
      let cid = id;
      if (id) {
        const [{ n }] = await tx.select({ n: count() }).from(classStudents).where(eq(classStudents.classId, id));
        if (v.capacity < n) throw new ActionError(`Kapasitas tidak boleh di bawah jumlah siswa saat ini (${n}).`);
        const r = await tx.update(classes).set({ ...v, updatedAt: new Date() }).where(eq(classes.id, id)).returning({ id: classes.id });
        if (!r.length) throw new ActionError("Kelas tidak ditemukan.");
      } else cid = (await tx.insert(classes).values(v).returning({ id: classes.id }))[0].id;
      await tx.delete(tutorAssignments).where(eq(tutorAssignments.classId, cid!));
      if (tutorList.length) await tx.insert(tutorAssignments).values(tutorList.map((t) => ({ ...t, classId: cid! }))).onConflictDoNothing();
      return cid!;
    });
    await audit(me, id ? "class.update" : "class.create", { entityType: "class", entityId: savedId, summary: v.name });
    return { ok: true, message: id ? "Kelas disimpan." : "Kelas dibuat.", data: { id: savedId } };
  });
}

export async function deleteClassAction(id: string): Promise<ActionState> {
  return act(async () => {
    const me = await assertStaff("academics.manage");
    const [{ n }] = await db.select({ n: count() }).from(studentEnrollments).where(eq(studentEnrollments.classId, id));
    if (n > 0) throw new ActionError("Kelas masih memiliki siswa. Pindahkan siswa atau ubah status kelas menjadi Dibatalkan/Selesai.");
    await db.delete(classes).where(eq(classes.id, id));
    await audit(me, "class.delete", { entityType: "class", entityId: id });
    return { ok: true, message: "Kelas dihapus." };
  });
}
void and;
