"use server";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { assignments, assignmentSubmissions, learningResources, mediaAssets } from "@/db/schema";
import { type ActionState, runAction } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { storage } from "@/lib/storage";

export async function updateMediaAction(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("media.manage");
    const displayName = String(fd.get("displayName") ?? "").trim().slice(0, 200);
    const altText = String(fd.get("altText") ?? "").trim().slice(0, 300) || null;
    if (!displayName) return { ok: false, fieldErrors: { displayName: "Nama wajib diisi." }, message: "Nama wajib diisi." };
    await db.update(mediaAssets).set({ displayName, altText, updatedAt: new Date() }).where(eq(mediaAssets.id, id));
    await audit(me, "media.update", { entityType: "media", entityId: id, summary: displayName });
    return { ok: true, message: "Disimpan." };
  });
}

export async function deleteMediaAction(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("media.manage");
    const [a] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
    if (!a) return { ok: false, message: "File tidak ditemukan." };
    if (a.purpose === "submission") return { ok: false, message: "File pengumpulan siswa tidak bisa dihapus dari sini." };
    const used = await Promise.all([
      db.select({ id: learningResources.id }).from(learningResources).where(eq(learningResources.assetId, id)).limit(1),
      db.select({ id: assignments.id }).from(assignments).where(eq(assignments.attachmentAssetId, id)).limit(1),
      db.select({ id: assignmentSubmissions.id }).from(assignmentSubmissions).where(or(eq(assignmentSubmissions.fileAssetId, id))).limit(1),
    ]);
    if (used.some((u) => u.length)) return { ok: false, message: "File masih dipakai di materi atau tugas. Hapus dari sana terlebih dahulu." };
    await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
    await storage().delete(a.storageKey).catch(() => undefined);
    await audit(me, "media.delete", { entityType: "media", entityId: id, summary: a.displayName });
    return { ok: true, message: "File dihapus. Pastikan tidak ada halaman yang masih memakai URL gambar ini." };
  });
}
