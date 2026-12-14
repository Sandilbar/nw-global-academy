"use server";
import { revalidatePath } from "next/cache";
import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courses, levels, modules, programs } from "@/db/schema";
import { parseForm, runAction, zInt, zOptional, zOptUuid, zRequired, zUuid, type ActionState } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/utils";
import { COURSE_STATUSES } from "@/components/admin/learning/labels";
import { cleanImageUrl, fieldError, isUuid, notFoundState, publishAuditAction, uniqueCourseSlug } from "@/components/admin/learning/server/util";
import { copyModuleLessons, courseStudentDataCount } from "./copy";

const courseSchema = z.object({
  id: zOptUuid(),
  programId: zUuid(),
  levelId: zOptUuid(),
  title: zRequired(200, "Judul course wajib diisi."),
  slug: zOptional(120),
  description: zOptional(3000),
  coverUrl: zOptional(500),
  status: z.enum(COURSE_STATUSES, { message: "Status tidak valid." }),
  sortOrder: zInt(0, 100000),
});

/** Create / update a course. */
export async function saveCourse(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const parsed = parseForm(courseSchema, fd);
    if (parsed.error) return parsed.error;
    const d = parsed.data;

    const [program] = await db.select({ id: programs.id }).from(programs).where(eq(programs.id, d.programId)).limit(1);
    if (!program) return fieldError("programId", "Program tidak ditemukan.");
    if (d.levelId) {
      const [lv] = await db.select({ id: levels.id }).from(levels).where(and(eq(levels.id, d.levelId), eq(levels.programId, d.programId))).limit(1);
      if (!lv) return fieldError("levelId", "Level tidak sesuai dengan program yang dipilih.");
    }
    const cover = cleanImageUrl(d.coverUrl);
    if (cover === false) return fieldError("coverUrl", "URL cover tidak valid.");

    const existing = d.id ? (await db.select().from(courses).where(eq(courses.id, d.id)).limit(1))[0] : undefined;
    if (d.id && !existing) return notFoundState("Course");

    let slug: string;
    if (d.slug) {
      slug = slugify(d.slug);
      if (!slug) return fieldError("slug", "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.");
      const [taken] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(existing ? and(eq(courses.slug, slug), ne(courses.id, existing.id)) : eq(courses.slug, slug))
        .limit(1);
      if (taken) return fieldError("slug", "Slug sudah dipakai course lain.");
    } else {
      slug = existing?.slug ?? (await uniqueCourseSlug(d.title));
    }

    const values = {
      programId: d.programId,
      levelId: d.levelId,
      title: d.title,
      slug,
      description: d.description,
      coverUrl: cover,
      status: d.status,
      sortOrder: d.sortOrder,
    };
    let id: string;
    if (existing) {
      id = existing.id;
      await db.update(courses).set(values).where(eq(courses.id, id));
      await audit(me, publishAuditAction(existing.status, d.status, "course.update"), {
        entityType: "course",
        entityId: id,
        summary: d.title,
        metadata: existing.status !== d.status ? { oldStatus: existing.status, newStatus: d.status } : undefined,
      });
    } else {
      const [row] = await db.insert(courses).values(values).returning({ id: courses.id });
      id = row.id;
      await audit(me, "course.create", { entityType: "course", entityId: id, summary: d.title, metadata: { status: d.status } });
      if (d.status === "published") await audit(me, "content.publish", { entityType: "course", entityId: id, summary: d.title });
    }
    revalidatePath("/admin/courses");
    revalidatePath(`/admin/courses/${id}`);
    return { ok: true, message: existing ? "Perubahan course tersimpan." : "Course dibuat. Silakan tambahkan modul & lesson.", data: { id, href: `/admin/courses/${id}` } };
  });
}

/** Quick publish/unpublish of a course (builder header). */
export async function setCourseStatus(id: string, status: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    const st = z.enum(COURSE_STATUSES).safeParse(status);
    if (!isUuid(id) || !st.success) return { ok: false, message: "Permintaan tidak valid." };
    const [c] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
    if (!c) return notFoundState("Course");
    await db.update(courses).set({ status: st.data }).where(eq(courses.id, id));
    await audit(me, publishAuditAction(c.status, st.data, "course.update"), {
      entityType: "course",
      entityId: id,
      summary: c.title,
      metadata: { oldStatus: c.status, newStatus: st.data },
    });
    revalidatePath("/admin/courses");
    revalidatePath(`/admin/courses/${id}`);
    return { ok: true, message: st.data === "published" ? "Course dipublikasikan." : st.data === "archived" ? "Course diarsipkan." : "Course dijadikan draft." };
  });
}

/** Delete a course — refused when students already have data in it (archive instead). */
export async function deleteCourse(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!isUuid(id)) return notFoundState("Course");
    const [c] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
    if (!c) return notFoundState("Course");
    const used = await courseStudentDataCount(id);
    if (used.progress + used.submissions + used.attempts > 0) {
      return {
        ok: false,
        message: `Course tidak dapat dihapus karena sudah memiliki data siswa (${used.progress} progres, ${used.submissions} pengumpulan, ${used.attempts} attempt kuis). Arsipkan course sebagai gantinya.`,
      };
    }
    await db.delete(courses).where(eq(courses.id, id));
    await audit(me, "course.delete", { entityType: "course", entityId: id, summary: c.title, metadata: { slug: c.slug } });
    revalidatePath("/admin/courses");
    return { ok: true, message: "Course dihapus.", data: { href: "/admin/courses" } };
  });
}

/** Deep copy: course (as draft) + modules + lessons + resource rows (+ class restrictions). Files are reused. */
export async function duplicateCourse(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!isUuid(id)) return notFoundState("Course");
    const [c] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
    if (!c) return notFoundState("Course");
    const slug = await uniqueCourseSlug(`${c.slug}-salinan`);
    const result = await db.transaction(async (tx) => {
      const [copy] = await tx
        .insert(courses)
        .values({
          programId: c.programId,
          levelId: c.levelId,
          title: `${c.title} (Salinan)`.slice(0, 200),
          slug,
          description: c.description,
          coverUrl: c.coverUrl,
          status: "draft",
          sortOrder: c.sortOrder,
        })
        .returning({ id: courses.id });
      const mods = await tx.select().from(modules).where(eq(modules.courseId, c.id)).orderBy(asc(modules.sortOrder), asc(modules.createdAt));
      let lessonCount = 0;
      for (const [i, m] of mods.entries()) {
        const [nm] = await tx
          .insert(modules)
          .values({ courseId: copy.id, title: m.title, description: m.description, sortOrder: i, status: m.status })
          .returning({ id: modules.id });
        lessonCount += await copyModuleLessons(tx, m.id, nm.id, copy.id);
      }
      return { id: copy.id, modules: mods.length, lessons: lessonCount };
    });
    await audit(me, "course.duplicate", {
      entityType: "course",
      entityId: result.id,
      summary: `Salinan dari "${c.title}"`,
      metadata: { sourceCourseId: c.id, modules: result.modules, lessons: result.lessons },
    });
    revalidatePath("/admin/courses");
    return {
      ok: true,
      message: `Course diduplikasi (${result.modules} modul, ${result.lessons} lesson) sebagai draft.`,
      data: { id: result.id, href: `/admin/courses/${result.id}` },
    };
  });
}
