"use server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { classes, courses, learningResources, lessonClassAccess, lessons, mediaAssets } from "@/db/schema";
import { type ActionState, parseForm, runAction, zBool, zLines, zOptInt, zOptional, zOptUuid, zRequired } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { sanitizeRichText, safeUrl, toEmbedUrl } from "@/lib/sanitize";
import { fromDateTimeLocal } from "@/lib/utils";

const UUID = /^[0-9a-f-]{36}$/i;
const lessonSchema = z.object({
  title: zRequired(200, "Judul wajib diisi."),
  description: zOptional(1000),
  objectives: zLines(),
  content: z.string().max(200_000).optional(),
  durationMinutes: zOptInt(0, 1000),
  status: z.enum(["draft", "published", "scheduled", "archived"]),
  publishAt: zOptional(20),
  accessMode: z.enum(["course", "classes"]),
});

export async function saveLessonAction(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!UUID.test(id)) return { ok: false, message: "Materi tidak ditemukan." };
    const parsed = parseForm(lessonSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    const publishAt = v.publishAt ? fromDateTimeLocal(v.publishAt) : null;
    if (v.status === "scheduled" && !publishAt) return { ok: false, fieldErrors: { publishAt: "Isi waktu publikasi." }, message: "Isi waktu publikasi untuk materi terjadwal." };
    const [l] = await db.select({ courseId: lessons.courseId, programId: courses.programId }).from(lessons).innerJoin(courses, eq(courses.id, lessons.courseId)).where(eq(lessons.id, id)).limit(1);
    if (!l) return { ok: false, message: "Materi tidak ditemukan." };
    const classIds = fd.getAll("classIds").map(String).filter((x) => UUID.test(x));
    if (v.accessMode === "classes" && !classIds.length) return { ok: false, message: "Pilih minimal satu kelas, atau buka untuk semua siswa kursus." };
    const valid = classIds.length ? (await db.select({ id: classes.id }).from(classes).where(and(inArray(classes.id, classIds), eq(classes.programId, l.programId)))).map((c) => c.id) : [];
    await db.transaction(async (tx) => {
      await tx.update(lessons).set({ ...v, content: v.content ? sanitizeRichText(v.content) : null, publishAt, updatedAt: new Date() }).where(eq(lessons.id, id));
      await tx.delete(lessonClassAccess).where(eq(lessonClassAccess.lessonId, id));
      if (v.accessMode === "classes" && valid.length) await tx.insert(lessonClassAccess).values(valid.map((classId) => ({ lessonId: id, classId })));
    });
    await audit(me, "lesson.update", { entityType: "lesson", entityId: id, summary: v.title });
    return { ok: true, message: "Materi disimpan." };
  });
}

const resSchema = z.object({
  type: z.enum(["pdf", "document", "presentation", "image", "video", "audio", "worksheet", "link", "embed"]),
  title: zRequired(200, "Judul wajib diisi."),
  description: zOptional(500),
  assetId: zOptUuid(),
  url: zOptional(1000),
  allowDownload: zBool(),
});

export async function saveResourceAction(lessonId: string, resourceId: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    if (!UUID.test(lessonId)) return { ok: false, message: "Materi tidak ditemukan." };
    const parsed = parseForm(resSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;
    if (v.url) {
      if ((v.type === "embed" || v.type === "video") && !v.assetId && !toEmbedUrl(v.url)) return { ok: false, fieldErrors: { url: "Gunakan link YouTube/Vimeo/Google Drive/Docs yang didukung." }, message: "URL embed tidak didukung." };
      if (!safeUrl(v.url)) return { ok: false, fieldErrors: { url: "URL tidak valid." }, message: "URL tidak valid." };
      v.url = safeUrl(v.url)!;
    }
    if (!v.assetId && !v.url) return { ok: false, message: "Upload file atau isi URL." };
    if (v.assetId) {
      const [a] = await db.select({ id: mediaAssets.id }).from(mediaAssets).where(eq(mediaAssets.id, v.assetId)).limit(1);
      if (!a) return { ok: false, message: "File tidak ditemukan." };
    }
    if (resourceId) await db.update(learningResources).set({ ...v, updatedAt: new Date() }).where(and(eq(learningResources.id, resourceId), eq(learningResources.lessonId, lessonId)));
    else {
      const n = (await db.select({ id: learningResources.id }).from(learningResources).where(eq(learningResources.lessonId, lessonId))).length;
      await db.insert(learningResources).values({ ...v, lessonId, sortOrder: n });
    }
    await audit(me, resourceId ? "resource.update" : "resource.create", { entityType: "lesson", entityId: lessonId, summary: v.title });
    return { ok: true, message: "Resource disimpan." };
  });
}

export async function deleteResourceAction(lessonId: string, resourceId: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("learning.manage");
    await db.delete(learningResources).where(and(eq(learningResources.id, resourceId), eq(learningResources.lessonId, lessonId)));
    await audit(me, "resource.delete", { entityType: "lesson", entityId: lessonId });
    return { ok: true, message: "Resource dihapus." };
  });
}

export async function moveResourceAction(lessonId: string, resourceId: string, dir: "up" | "down"): Promise<ActionState> {
  return runAction(async () => {
    await assertStaff("learning.manage");
    const list = await db.select({ id: learningResources.id }).from(learningResources).where(eq(learningResources.lessonId, lessonId)).orderBy(asc(learningResources.sortOrder), asc(learningResources.createdAt));
    const i = list.findIndex((r) => r.id === resourceId);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return { ok: true };
    [list[i], list[j]] = [list[j], list[i]];
    await db.transaction(async (tx) => { for (const [k, r] of list.entries()) await tx.update(learningResources).set({ sortOrder: k }).where(eq(learningResources.id, r.id)); });
    return { ok: true };
  });
}
