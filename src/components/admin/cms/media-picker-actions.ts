"use server";
import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { AuthError, assertStaff } from "@/lib/auth/session";
import type { Permission } from "@/lib/auth/permissions";
import { likeTerm } from "./server";

export type PickerImage = { id: string; url: string; displayName: string; altText: string | null };

const PICKER_PERMS: Permission[] = ["media.manage", "website.manage", "articles.manage", "academics.manage"];

/** Public library images for the "Pilih dari Media Library" picker used by CMS image fields. */
export async function searchPublicImages(q: unknown, page: unknown): Promise<{ ok: boolean; items: PickerImage[]; total: number; perPage: number; message?: string }> {
  const perPage = 24;
  try {
    const me = await assertStaff();
    if (!PICKER_PERMS.some((p) => me.permissions.has(p))) throw new AuthError("Anda tidak memiliki izin untuk tindakan ini.");
    const term = typeof q === "string" ? q.trim().slice(0, 100) : "";
    const p = typeof page === "number" && Number.isInteger(page) && page > 0 && page < 1000 ? page : 1;
    const where = and(
      eq(mediaAssets.visibility, "public"),
      eq(mediaAssets.category, "image"),
      eq(mediaAssets.purpose, "library"),
      term ? or(ilike(mediaAssets.displayName, likeTerm(term)), ilike(mediaAssets.originalName, likeTerm(term))) : undefined,
    );
    const [rows, [{ n }]] = await Promise.all([
      db
        .select({ id: mediaAssets.id, displayName: mediaAssets.displayName, altText: mediaAssets.altText })
        .from(mediaAssets)
        .where(where)
        .orderBy(desc(mediaAssets.createdAt))
        .limit(perPage)
        .offset((p - 1) * perPage),
      db.select({ n: count() }).from(mediaAssets).where(where),
    ]);
    return { ok: true, items: rows.map((r) => ({ ...r, url: `/media/${r.id}` })), total: Number(n), perPage };
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, items: [], total: 0, perPage, message: e.message };
    console.error(e);
    return { ok: false, items: [], total: 0, perPage, message: "Gagal memuat media." };
  }
}
