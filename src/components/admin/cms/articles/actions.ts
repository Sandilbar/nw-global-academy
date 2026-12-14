"use server";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { articleTags, articles, categories, tags } from "@/db/schema";
import { assertStaff } from "@/lib/auth/session";
import { type ActionState, parseForm, runAction, zBool, zOptUuid, zOptional, zRequired } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { sanitizeRichText, toPlainText } from "@/lib/sanitize";
import { slugify } from "@/lib/utils";
import { assertOneOf, assertUuid, revalidatePublic, zDateTimeLocal, zOptImage, zSlug } from "../server";
import { ARTICLE_CONFIG, ARTICLE_STATUSES, type ArticleType } from "./config";

const TYPES = ["resource", "news"] as const;

const schema = z.object({
  title: zRequired(200, "Judul wajib diisi."),
  slug: zSlug(),
  excerpt: zOptional(400),
  content: z.string().max(300_000, "Konten terlalu panjang.").optional(),
  thumbnailUrl: zOptImage(),
  categoryId: zOptUuid(),
  tags: z.string().max(1000).optional(),
  authorName: zOptional(120),
  status: z.enum(ARTICLE_STATUSES, "Status tidak valid."),
  publishedAt: zDateTimeLocal(),
  featured: zBool(),
  seoTitle: zOptional(120),
  seoDescription: zOptional(300),
});

/** "a, b , A" → unique [{name, slug}] (max 15). */
function parseTags(input: string | undefined) {
  const out = new Map<string, string>();
  for (const raw of (input ?? "").split(",")) {
    const name = raw.trim().replace(/\s+/g, " ").slice(0, 40);
    const slug = slugify(name);
    if (name && slug && !out.has(slug)) out.set(slug, name);
  }
  return [...out.entries()].map(([slug, name]) => ({ slug, name }));
}

function revalidateArticle(type: ArticleType, slugs: string[]) {
  const base = ARTICLE_CONFIG[type].publicBase;
  revalidatePublic("/", base, ...slugs.map((s) => `${base}/${s}`), ARTICLE_CONFIG[type].basePath);
}

export async function saveArticle(type: ArticleType, id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("articles.manage");
    assertOneOf(type, TYPES);
    if (id !== null) assertUuid(id);
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const v = parsed.data;

    const slug = v.slug || slugify(v.title);
    if (!slug) return { ok: false, message: "Periksa kembali isian formulir.", fieldErrors: { slug: "Slug tidak dapat dibuat dari judul. Isi slug secara manual." } };
    const dupe = await db
      .select({ id: articles.id })
      .from(articles)
      .where(and(eq(articles.type, type), eq(articles.slug, slug), id ? ne(articles.id, id) : undefined))
      .limit(1);
    if (dupe.length) return { ok: false, message: "Slug sudah dipakai.", fieldErrors: { slug: "Slug sudah dipakai artikel lain. Gunakan slug berbeda." } };

    if (v.categoryId) {
      const [cat] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.id, v.categoryId), eq(categories.type, type))).limit(1);
      if (!cat) return { ok: false, message: "Kategori tidak valid.", fieldErrors: { categoryId: "Kategori tidak valid." } };
    }

    let publishedAt = v.publishedAt;
    if (v.status === "scheduled") {
      if (!publishedAt || publishedAt.getTime() <= Date.now())
        return { ok: false, message: "Periksa kembali isian formulir.", fieldErrors: { publishedAt: "Artikel terjadwal membutuhkan tanggal terbit di masa depan." } };
    }
    if (v.status === "published" && !publishedAt) publishedAt = new Date();

    const content = sanitizeRichText(v.content);
    const values = {
      title: v.title,
      slug,
      excerpt: v.excerpt ? toPlainText(v.excerpt, 400) : null,
      content: content || null,
      thumbnailUrl: v.thumbnailUrl,
      categoryId: v.categoryId,
      authorName: v.authorName ?? me.name,
      status: v.status,
      publishedAt,
      featured: v.featured,
      seoTitle: v.seoTitle,
      seoDescription: v.seoDescription,
    };
    const tagList = parseTags(v.tags);

    let oldSlug: string | null = null;
    let oldStatus: string | null = null;
    const articleId = await db.transaction(async (tx) => {
      let aid: string;
      if (id) {
        const [cur] = await tx.select({ slug: articles.slug, status: articles.status }).from(articles).where(and(eq(articles.id, id), eq(articles.type, type))).limit(1);
        if (!cur) return null;
        oldSlug = cur.slug;
        oldStatus = cur.status;
        await tx.update(articles).set(values).where(eq(articles.id, id));
        aid = id;
      } else {
        const [row] = await tx.insert(articles).values({ ...values, type, authorId: me.id }).returning({ id: articles.id });
        aid = row.id;
      }
      await tx.delete(articleTags).where(eq(articleTags.articleId, aid));
      if (tagList.length) {
        await tx.insert(tags).values(tagList).onConflictDoNothing({ target: tags.slug });
        const ids = await tx.select({ id: tags.id }).from(tags).where(inArray(tags.slug, tagList.map((t) => t.slug)));
        await tx.insert(articleTags).values(ids.map((t) => ({ articleId: aid, tagId: t.id }))).onConflictDoNothing();
      }
      return aid;
    });
    if (!articleId) return { ok: false, message: "Artikel tidak ditemukan." };

    const action = !id ? "article.create" : oldStatus !== "published" && v.status === "published" ? "article.publish" : "article.update";
    await audit(me, action, {
      entityType: "article",
      entityId: articleId,
      summary: `${ARTICLE_CONFIG[type].title}: ${v.title}`,
      metadata: { type, status: v.status, slug, ...(oldSlug && oldSlug !== slug ? { oldSlug } : {}) },
    });
    revalidateArticle(type, oldSlug && oldSlug !== slug ? [slug, oldSlug] : [slug]);
    return { ok: true, message: id ? "Perubahan disimpan." : "Artikel dibuat.", data: { id: articleId } };
  });
}

export async function deleteArticle(type: ArticleType, id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("articles.manage");
    assertOneOf(type, TYPES);
    assertUuid(id);
    const [row] = await db.delete(articles).where(and(eq(articles.id, id), eq(articles.type, type))).returning({ title: articles.title, slug: articles.slug });
    if (!row) return { ok: false, message: "Artikel tidak ditemukan." };
    await audit(me, "article.delete", { entityType: "article", entityId: id, summary: `${ARTICLE_CONFIG[type].title}: ${row.title}`, metadata: { type, slug: row.slug } });
    revalidateArticle(type, [row.slug]);
    return { ok: true, message: "Artikel dihapus." };
  });
}
