"use server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { pageSections, pages } from "@/db/schema";
import { assertStaff } from "@/lib/auth/session";
import { type ActionState, parseForm, runAction, zBool, zOptional, zRequired } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { sanitizeRichText } from "@/lib/sanitize";
import { assertOneOf, assertUuid, isImageUrl, isSafeHref, moveInOrder, revalidatePublic, zOptImage } from "@/components/admin/cms/server";
import { PAGE_PATHS } from "@/components/admin/cms/options";
import { DATA_KEYS, fieldsFor } from "@/components/admin/cms/sections";

function revalidatePage(key: string) {
  revalidatePublic(PAGE_PATHS[key] ?? "/");
  revalidatePublic(`/admin/pages/${key}`);
}

/* ------------------------------------------------------------------ SEO ---- */

const seoSchema = z.object({
  title: zRequired(120, "Judul halaman wajib diisi."),
  seoTitle: zOptional(120),
  seoDescription: zOptional(300),
  ogImageUrl: zOptImage(),
});

export async function savePageSeo(pageId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(pageId);
    const parsed = parseForm(seoSchema, fd);
    if (parsed.error) return parsed.error;
    const [page] = await db.select().from(pages).where(eq(pages.id, pageId)).limit(1);
    if (!page) return { ok: false, message: "Halaman tidak ditemukan." };
    await db.update(pages).set(parsed.data).where(eq(pages.id, pageId));
    await audit(me, "page.update", { entityType: "page", entityId: pageId, summary: `SEO halaman ${page.key}`, metadata: { key: page.key } });
    revalidatePage(page.key);
    return { ok: true, message: "Pengaturan halaman disimpan." };
  });
}

/* ------------------------------------------------------------------ sections: toggle / reorder ---- */

async function sectionWithPage(sectionId: string) {
  const [row] = await db
    .select({ s: pageSections, pageKey: pages.key })
    .from(pageSections)
    .innerJoin(pages, eq(pages.id, pageSections.pageId))
    .where(eq(pageSections.id, sectionId))
    .limit(1);
  return row;
}

export async function toggleSection(sectionId: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(sectionId);
    const row = await sectionWithPage(sectionId);
    if (!row) return { ok: false, message: "Section tidak ditemukan." };
    const enabled = !row.s.enabled;
    await db.update(pageSections).set({ enabled }).where(eq(pageSections.id, sectionId));
    await audit(me, "page.section_update", {
      entityType: "page_section",
      entityId: sectionId,
      summary: `${enabled ? "Menampilkan" : "Menyembunyikan"} section ${row.pageKey}/${row.s.key}`,
      metadata: { enabled },
    });
    revalidatePage(row.pageKey);
    return { ok: true, message: enabled ? "Section ditampilkan." : "Section disembunyikan." };
  });
}

export async function moveSection(sectionId: string, dir: "up" | "down"): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(sectionId);
    assertOneOf(dir, ["up", "down"] as const);
    const row = await sectionWithPage(sectionId);
    if (!row) return { ok: false, message: "Section tidak ditemukan." };
    const moved = await db.transaction(async (tx) => {
      const all = await tx
        .select({ id: pageSections.id, sortOrder: pageSections.sortOrder })
        .from(pageSections)
        .where(eq(pageSections.pageId, row.s.pageId))
        .orderBy(asc(pageSections.sortOrder), asc(pageSections.key));
      return moveInOrder(
        all.map((r) => r.id),
        new Map(all.map((r) => [r.id, r.sortOrder])),
        sectionId,
        dir,
        (id, sortOrder) => tx.update(pageSections).set({ sortOrder }).where(eq(pageSections.id, id)),
      );
    });
    if (!moved) return { ok: false, message: "Section sudah berada di posisi paling " + (dir === "up" ? "atas." : "bawah.") };
    await audit(me, "page.section_reorder", { entityType: "page_section", entityId: sectionId, summary: `Urutan section ${row.pageKey}/${row.s.key} (${dir === "up" ? "naik" : "turun"})` });
    revalidatePage(row.pageKey);
    return { ok: true, message: "Urutan section diperbarui." };
  });
}

/* ------------------------------------------------------------------ sections: edit ---- */

const ctaSchema = z
  .object({ label: z.string().trim().max(60, "Teks tombol maksimal 60 karakter."), href: z.string().trim().max(500, "Tautan maksimal 500 karakter.") })
  .superRefine((v, ctx) => {
    if (v.label && !v.href) ctx.addIssue({ code: "custom", message: "Tautan tombol wajib diisi bila teks tombol diisi.", path: ["href"] });
    if (!v.label && v.href) ctx.addIssue({ code: "custom", message: "Teks tombol wajib diisi bila tautan diisi.", path: ["label"] });
    if (v.href && !isSafeHref(v.href)) ctx.addIssue({ code: "custom", message: "Tautan tombol harus diawali /, #, https://, mailto: atau tel:.", path: ["href"] });
  });

const strList = (max: number, maxLen: number, label: string) =>
  z
    .array(z.string().trim().max(maxLen, `${label}: maksimal ${maxLen} karakter per baris.`))
    .max(max, `${label}: maksimal ${max} baris.`)
    .transform((a) => a.filter(Boolean));

const dataSchema = z
  .object({
    primaryCta: ctaSchema,
    secondaryCta: ctaSchema,
    cta: ctaSchema,
    badges: strList(8, 80, "Badge"),
    imageCaption: z.string().trim().max(120, "Keterangan gambar maksimal 120 karakter."),
    items: z
      .array(
        z.object({
          icon: z
            .string()
            .trim()
            .max(40)
            .refine((v) => v === "" || /^[A-Z][A-Za-z0-9]+$/.test(v), "Nama ikon tidak valid (contoh: Users, GraduationCap)."),
          title: z.string().trim().min(1, "Setiap item wajib memiliki judul.").max(80, "Judul item maksimal 80 karakter."),
          text: z.string().trim().max(400, "Teks item maksimal 400 karakter."),
        }),
      )
      .max(12, "Maksimal 12 item."),
    anchor: z
      .string()
      .trim()
      .max(40)
      .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Anchor hanya boleh huruf kecil, angka, dan tanda hubung."),
    points: strList(12, 160, "Poin"),
    limit: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 24), "Jumlah maksimal harus 1–24.")
      .transform((v) => (v === "" ? null : Number(v))),
    vision: z.string().trim().max(600, "Visi maksimal 600 karakter."),
    mission: strList(12, 300, "Misi"),
  })
  .partial();

const sectionSchema = z.object({
  eyebrow: zOptional(120),
  title: zOptional(200),
  subtitle: zOptional(600),
  body: z.string().max(100_000, "Isi terlalu panjang.").optional(),
  imageUrl: z.string().trim().max(500).optional(),
  enabled: zBool(),
});

function firstIssue(err: z.ZodError) {
  const i = err.issues[0];
  return i?.message ?? "Data section tidak valid.";
}

export async function saveSection(sectionId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(sectionId);
    const row = await sectionWithPage(sectionId);
    if (!row) return { ok: false, message: "Section tidak ditemukan." };
    const fields = fieldsFor(row.s.type);
    const parsed = parseForm(sectionSchema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;

    const patch: Partial<typeof pageSections.$inferInsert> = { enabled: v.enabled };
    if (fields.includes("eyebrow")) patch.eyebrow = v.eyebrow;
    if (fields.includes("title")) patch.title = v.title;
    if (fields.includes("subtitle")) patch.subtitle = v.subtitle;
    if (fields.includes("body")) patch.body = sanitizeRichText(v.body) || null;
    if (fields.includes("image")) {
      const img = v.imageUrl ?? "";
      if (!isImageUrl(img)) return { ok: false, message: "Gambar tidak valid.", fieldErrors: { imageUrl: "Gambar harus dari Media Library (/media/…), /images/… atau URL https://." } };
      patch.imageUrl = img || null;
    }

    if (fields.includes("raw")) {
      let raw: unknown;
      try {
        raw = JSON.parse(String(fd.get("rawData") ?? "{}") || "{}");
      } catch {
        return { ok: false, message: "Data JSON tidak valid." };
      }
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, message: "Data JSON harus berupa objek { … }." };
      if (JSON.stringify(raw).length > 20_000) return { ok: false, message: "Data JSON terlalu besar." };
      patch.data = raw as Record<string, unknown>;
    } else {
      let incoming: unknown;
      try {
        incoming = JSON.parse(String(fd.get("data") ?? "{}") || "{}");
      } catch {
        return { ok: false, message: "Data section tidak valid." };
      }
      const allowed = Object.fromEntries(
        Object.entries((incoming && typeof incoming === "object" ? incoming : {}) as Record<string, unknown>).filter(([k]) => fields.includes(k as never)),
      );
      const d = dataSchema.safeParse(allowed);
      if (!d.success) return { ok: false, message: firstIssue(d.error) };
      // merge: keep keys the editor does not own, replace/remove owned keys
      const next: Record<string, unknown> = { ...(row.s.data ?? {}) };
      for (const k of DATA_KEYS) {
        if (!fields.includes(k)) continue;
        const val = d.data[k];
        const empty =
          val === undefined ||
          val === null ||
          val === "" ||
          (Array.isArray(val) && val.length === 0) ||
          (typeof val === "object" && !Array.isArray(val) && "label" in val && !val.label && !val.href);
        if (empty) delete next[k];
        else next[k] = val;
      }
      patch.data = next;
    }

    await db.update(pageSections).set(patch).where(eq(pageSections.id, sectionId));
    await audit(me, "page.section_update", {
      entityType: "page_section",
      entityId: sectionId,
      summary: `Mengubah section ${row.pageKey}/${row.s.key}`,
      metadata: { page: row.pageKey, key: row.s.key, type: row.s.type, enabled: v.enabled },
    });
    revalidatePage(row.pageKey);
    return { ok: true, message: "Section disimpan." };
  });
}
