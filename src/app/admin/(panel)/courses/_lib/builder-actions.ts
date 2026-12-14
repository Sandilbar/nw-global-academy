"use server";
import { revalidatePath } from "next/cache";
import { and, asc, eq, gt, max, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courses, lessons, modules } from "@/db/schema";
import { parseForm, runAction, zOptional, zOptUuid, zRequired, zUuid, type ActionState } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { MODULE_STATUSES } from "@/components/admin/learning/labels";
import { isUuid, notFoundState, publishAuditAction } from "@/components/admin/learning/server/util";
import { copyLesson, copyModuleLessons, lessonProgressCount } from "./copy";

const ids = z.array(z.string().uuid()).min(1).max(1000);
const quickStatus = z.enum(["published", "draft"]);

function revalidateCourse(courseId: string) {
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/admin/courses");
  revalidatePath("/admin/modules");
  revalidatePath("/admin/lessons");
}

/* ------------------------------------------------------------------ modules ---- */

const moduleSchema = z.object({
  id: zOptUuid(),
  courseId: zUuid(),
  title: zRequired(200, "Judul modul wajib diisi."),
  description: zOptional(2000),
  status: z.enum(MODULE_STATUSES, { message: "Status tidak valid." }),
});

export async function saveModule(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const parsed = parseForm(moduleSchema, fd);
    if (parsed.error) return parsed.error;
    const d = parsed.data;
    const [course] = await db.select({ id: courses.id }).from(courses).where(eq(courses.id, d.courseId)).limit(1);
    if (!course) return notFoundState("Course");
    if (d.id) {
      const [m] = await db.select().from(modules).where(and(eq(modules.id, d.id), eq(modules.courseId, d.courseId))).limit(1);
      if (!m) return notFoundState("Modul");
      await db.update(modules).set({ title: d.title, description: d.description, status: d.status }).where(eq(modules.id, m.id));
      await audit(me, publishAuditAction(m.status, d.status, "module.update"), { entityType: "module", entityId: m.id, summary: d.title });
    } else {
      const [{ top }] = await db.select({ top: max(modules.sortOrder) }).from(modules).where(eq(modules.courseId, d.courseId));
      const [row] = await db
        .insert(modules)
        .values({ courseId: d.courseId, title: d.title, description: d.description, status: d.status, sortOrder: (top ?? -1) + 1 })
        .returning({ id: modules.id });
      await audit(me, "module.create", { entityType: "module", entityId: row.id, summary: d.title, metadata: { courseId: d.courseId } });
    }
    revalidateCourse(d.courseId);
    return { ok: true, message: d.id ? "Modul diperbarui." : "Modul ditambahkan." };
  });
}

export async function setModuleStatus(id: string, status: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const st = quickStatus.safeParse(status);
    if (!isUuid(id) || !st.success) return { ok: false, message: "Permintaan tidak valid." };
    const [m] = await db.select().from(modules).where(eq(modules.id, id)).limit(1);
    if (!m) return notFoundState("Modul");
    await db.update(modules).set({ status: st.data }).where(eq(modules.id, id));
    await audit(me, publishAuditAction(m.status, st.data, "module.update"), {
      entityType: "module",
      entityId: id,
      summary: m.title,
      metadata: { oldStatus: m.status, newStatus: st.data },
    });
    revalidateCourse(m.courseId);
    return { ok: true, message: st.data === "published" ? "Modul dipublikasikan." : "Modul dijadikan draft (disembunyikan dari siswa)." };
  });
}

export async function deleteModule(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!isUuid(id)) return notFoundState("Modul");
    const [m] = await db.select().from(modules).where(eq(modules.id, id)).limit(1);
    if (!m) return notFoundState("Modul");
    const ls = await db.select({ id: lessons.id }).from(lessons).where(eq(lessons.moduleId, id));
    const used = await lessonProgressCount(ls.map((l) => l.id));
    if (used > 0) {
      return { ok: false, message: `Modul tidak dapat dihapus: ${used} catatan progres siswa terkait lesson di dalamnya. Arsipkan modul sebagai gantinya.` };
    }
    await db.delete(modules).where(eq(modules.id, id));
    await audit(me, "module.delete", { entityType: "module", entityId: id, summary: m.title, metadata: { courseId: m.courseId, lessons: ls.length } });
    revalidateCourse(m.courseId);
    return { ok: true, message: "Modul dihapus." };
  });
}

/** Copy a module (with its lessons & resource rows) right after the original. */
export async function duplicateModule(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!isUuid(id)) return notFoundState("Modul");
    const [m] = await db.select().from(modules).where(eq(modules.id, id)).limit(1);
    if (!m) return notFoundState("Modul");
    const res = await db.transaction(async (tx) => {
      // make room right after the original
      await tx
        .update(modules)
        .set({ sortOrder: sql`${modules.sortOrder} + 1` })
        .where(and(eq(modules.courseId, m.courseId), gt(modules.sortOrder, m.sortOrder)));
      const [nm] = await tx
        .insert(modules)
        .values({ courseId: m.courseId, title: `${m.title} (Salinan)`.slice(0, 200), description: m.description, status: "draft", sortOrder: m.sortOrder + 1 })
        .returning({ id: modules.id });
      const n = await copyModuleLessons(tx, m.id, nm.id, m.courseId);
      return { id: nm.id, lessons: n };
    });
    await audit(me, "module.duplicate", { entityType: "module", entityId: res.id, summary: `Salinan dari "${m.title}"`, metadata: { sourceModuleId: m.id, lessons: res.lessons } });
    revalidateCourse(m.courseId);
    return { ok: true, message: `Modul diduplikasi sebagai draft (${res.lessons} lesson).` };
  });
}

export async function reorderModules(courseId: string, orderedIds: string[]): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const list = ids.safeParse(orderedIds);
    if (!isUuid(courseId) || !list.success) return { ok: false, message: "Urutan tidak valid." };
    const existing = await db.select({ id: modules.id }).from(modules).where(eq(modules.courseId, courseId));
    const set = new Set(existing.map((m) => m.id));
    if (list.data.length !== set.size || new Set(list.data).size !== set.size || list.data.some((x) => !set.has(x))) {
      return { ok: false, message: "Daftar modul berubah. Muat ulang halaman lalu coba lagi." };
    }
    await db.transaction(async (tx) => {
      for (const [i, mid] of list.data.entries()) await tx.update(modules).set({ sortOrder: i }).where(and(eq(modules.id, mid), eq(modules.courseId, courseId)));
    });
    await audit(me, "module.reorder", { entityType: "course", entityId: courseId, summary: "Urutan modul diubah" });
    revalidateCourse(courseId);
    return { ok: true, message: "Urutan modul disimpan." };
  });
}

/* ------------------------------------------------------------------ lessons ---- */

const newLessonSchema = z.object({ moduleId: zUuid(), title: zRequired(200, "Judul lesson wajib diisi.") });

export async function createLesson(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const parsed = parseForm(newLessonSchema, fd);
    if (parsed.error) return parsed.error;
    const [m] = await db.select().from(modules).where(eq(modules.id, parsed.data.moduleId)).limit(1);
    if (!m) return notFoundState("Modul");
    const [{ top }] = await db.select({ top: max(lessons.sortOrder) }).from(lessons).where(eq(lessons.moduleId, m.id));
    const [row] = await db
      .insert(lessons)
      .values({ moduleId: m.id, courseId: m.courseId, title: parsed.data.title, status: "draft", sortOrder: (top ?? -1) + 1 })
      .returning({ id: lessons.id });
    await audit(me, "lesson.create", { entityType: "lesson", entityId: row.id, summary: parsed.data.title, metadata: { moduleId: m.id, courseId: m.courseId } });
    revalidateCourse(m.courseId);
    return { ok: true, message: "Lesson ditambahkan sebagai draft.", data: { id: row.id } };
  });
}

export async function setLessonStatus(id: string, status: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const st = quickStatus.safeParse(status);
    if (!isUuid(id) || !st.success) return { ok: false, message: "Permintaan tidak valid." };
    const [l] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    if (!l) return notFoundState("Lesson");
    await db.update(lessons).set({ status: st.data, publishAt: null }).where(eq(lessons.id, id));
    await audit(me, publishAuditAction(l.status, st.data, "lesson.update"), {
      entityType: "lesson",
      entityId: id,
      summary: l.title,
      metadata: { oldStatus: l.status, newStatus: st.data },
    });
    revalidateCourse(l.courseId);
    revalidatePath(`/admin/lessons/${id}`);
    return { ok: true, message: st.data === "published" ? "Lesson dipublikasikan." : "Lesson dijadikan draft (disembunyikan dari siswa)." };
  });
}

export async function duplicateLesson(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!isUuid(id)) return notFoundState("Lesson");
    const [l] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    if (!l) return notFoundState("Lesson");
    const newId = await db.transaction(async (tx) => {
      await tx
        .update(lessons)
        .set({ sortOrder: sql`${lessons.sortOrder} + 1` })
        .where(and(eq(lessons.moduleId, l.moduleId), gt(lessons.sortOrder, l.sortOrder)));
      return copyLesson(tx, l, { moduleId: l.moduleId, courseId: l.courseId, title: `${l.title} (Salinan)`, status: "draft", sortOrder: l.sortOrder + 1 });
    });
    await audit(me, "lesson.duplicate", { entityType: "lesson", entityId: newId, summary: `Salinan dari "${l.title}"`, metadata: { sourceLessonId: l.id } });
    revalidateCourse(l.courseId);
    return { ok: true, message: "Lesson diduplikasi sebagai draft (resource ikut tersalin)." };
  });
}

export async function reorderLessons(moduleId: string, orderedIds: string[]): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const list = ids.safeParse(orderedIds);
    if (!isUuid(moduleId) || !list.success) return { ok: false, message: "Urutan tidak valid." };
    const [m] = await db.select().from(modules).where(eq(modules.id, moduleId)).limit(1);
    if (!m) return notFoundState("Modul");
    const existing = await db.select({ id: lessons.id }).from(lessons).where(eq(lessons.moduleId, moduleId)).orderBy(asc(lessons.sortOrder));
    const set = new Set(existing.map((l) => l.id));
    if (list.data.length !== set.size || new Set(list.data).size !== set.size || list.data.some((x) => !set.has(x))) {
      return { ok: false, message: "Daftar lesson berubah. Muat ulang halaman lalu coba lagi." };
    }
    await db.transaction(async (tx) => {
      for (const [i, lid] of list.data.entries()) await tx.update(lessons).set({ sortOrder: i }).where(and(eq(lessons.id, lid), eq(lessons.moduleId, moduleId)));
    });
    await audit(me, "lesson.reorder", { entityType: "module", entityId: moduleId, summary: `Urutan lesson di "${m.title}" diubah` });
    revalidateCourse(m.courseId);
    return { ok: true, message: "Urutan lesson disimpan." };
  });
}

export async function deleteLesson(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!isUuid(id)) return notFoundState("Lesson");
    const [l] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    if (!l) return notFoundState("Lesson");
    const used = await lessonProgressCount([id]);
    if (used > 0) return { ok: false, message: `Lesson tidak dapat dihapus: ${used} siswa sudah memiliki progres. Arsipkan lesson sebagai gantinya.` };
    await db.delete(lessons).where(eq(lessons.id, id));
    await audit(me, "lesson.delete", { entityType: "lesson", entityId: id, summary: l.title, metadata: { moduleId: l.moduleId, courseId: l.courseId } });
    revalidateCourse(l.courseId);
    return { ok: true, message: "Lesson dihapus.", data: { href: `/admin/courses/${l.courseId}` } };
  });
}
