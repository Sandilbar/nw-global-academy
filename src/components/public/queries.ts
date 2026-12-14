import "server-only";
import { cache } from "react";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  announcements,
  articleTags,
  articles,
  categories,
  events,
  faqs,
  galleryItems,
  levels,
  navigationItems,
  pageSections,
  pages,
  programs,
  tags,
  testimonials,
  tutors,
} from "@/db/schema";

export type PageSection = typeof pageSections.$inferSelect;
export type Program = typeof programs.$inferSelect;
export type Level = typeof levels.$inferSelect;
export type NavItem = { id: string; label: string; href: string; openInNewTab: boolean };
export type ArticleType = "resource" | "news";

const now = sql`now()`;

/* ---------------- pages ---------------- */

export const getPageData = cache(async (key: string) => {
  const [page] = await db.select().from(pages).where(eq(pages.key, key)).limit(1);
  if (!page) return { page: null, sections: [] as PageSection[] };
  const sections = await db
    .select()
    .from(pageSections)
    .where(and(eq(pageSections.pageId, page.id), eq(pageSections.enabled, true)))
    .orderBy(asc(pageSections.sortOrder), asc(pageSections.key));
  return { page, sections };
});

/** The home page's CTA section (reused at the bottom of inner pages so the copy stays CMS-managed). */
export async function getHomeCta(): Promise<PageSection | null> {
  const { sections } = await getPageData("home");
  return sections.find((s) => s.type === "cta") ?? null;
}

/* ---------------- navigation & announcements ---------------- */

export const getNavigation = cache(async () => {
  const rows = await db
    .select({ id: navigationItems.id, location: navigationItems.location, label: navigationItems.label, href: navigationItems.href, openInNewTab: navigationItems.openInNewTab })
    .from(navigationItems)
    .where(eq(navigationItems.enabled, true))
    .orderBy(asc(navigationItems.sortOrder), asc(navigationItems.label));
  const by = (loc: string): NavItem[] => rows.filter((r) => r.location === loc).map(({ id, label, href, openInNewTab }) => ({ id, label, href, openInNewTab }));
  return { header: by("header"), explore: by("footer_explore"), legal: by("footer_legal") };
});

export const getSiteBarAnnouncement = cache(async () => {
  const [a] = await db
    .select({ id: announcements.id, title: announcements.title, body: announcements.body, linkLabel: announcements.linkLabel, linkUrl: announcements.linkUrl, kind: announcements.kind, updatedAt: announcements.updatedAt })
    .from(announcements)
    .where(
      and(
        eq(announcements.scope, "site_bar"),
        eq(announcements.status, "published"),
        or(isNull(announcements.startsAt), lte(announcements.startsAt, now)),
        or(isNull(announcements.endsAt), gte(announcements.endsAt, now)),
      ),
    )
    .orderBy(desc(announcements.pinned), sql`${announcements.startsAt} desc nulls last`, desc(announcements.createdAt))
    .limit(1);
  return a ?? null;
});

/* ---------------- programs ---------------- */

export const listPublishedPrograms = cache(async () =>
  db.select().from(programs).where(eq(programs.status, "published")).orderBy(asc(programs.sortOrder), asc(programs.name)),
);

export const listLevelsByProgram = cache(async () => {
  const progs = await listPublishedPrograms();
  const ids = progs.map((p) => p.id);
  const rows = ids.length ? await db.select().from(levels).where(inArray(levels.programId, ids)).orderBy(asc(levels.sortOrder), asc(levels.name)) : [];
  const map = new Map<string, Level[]>();
  for (const l of rows) map.set(l.programId, [...(map.get(l.programId) ?? []), l]);
  return map;
});

export const getPublishedProgram = cache(async (slug: string) => {
  if (!slug || slug.length > 200) return null;
  const [p] = await db.select().from(programs).where(and(eq(programs.slug, slug), eq(programs.status, "published"))).limit(1);
  if (!p) return null;
  const lv = await db.select().from(levels).where(eq(levels.programId, p.id)).orderBy(asc(levels.sortOrder), asc(levels.name));
  return { ...p, levels: lv };
});

/* ---------------- tutors ---------------- */

export const listPublicTutors = cache(async () =>
  db
    .select({
      id: tutors.id,
      slug: tutors.slug,
      honorific: tutors.honorific,
      name: tutors.name,
      headline: tutors.headline,
      photoUrl: tutors.photoUrl,
      bio: tutors.bio,
      education: tutors.education,
      expertise: tutors.expertise,
      certifications: tutors.certifications,
      achievements: tutors.achievements,
      experience: tutors.experience,
      socialLinks: tutors.socialLinks,
    })
    .from(tutors)
    .where(and(eq(tutors.showOnWebsite, true), eq(tutors.status, "active")))
    .orderBy(asc(tutors.sortOrder), asc(tutors.name)),
);
export type PublicTutor = Awaited<ReturnType<typeof listPublicTutors>>[number];

/* ---------------- articles ---------------- */

/** Public rule: published (publishedAt null or past) OR scheduled with publishedAt in the past. */
export function publicArticleFilter(type: ArticleType): SQL {
  return and(
    eq(articles.type, type),
    or(
      and(eq(articles.status, "published"), or(isNull(articles.publishedAt), lte(articles.publishedAt, now))),
      and(eq(articles.status, "scheduled"), lte(articles.publishedAt, now)),
    ),
  )!;
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => "\\" + m);

const cardColumns = {
  id: articles.id,
  type: articles.type,
  slug: articles.slug,
  title: articles.title,
  excerpt: articles.excerpt,
  thumbnailUrl: articles.thumbnailUrl,
  publishedAt: articles.publishedAt,
  createdAt: articles.createdAt,
  featured: articles.featured,
  authorName: articles.authorName,
  categoryName: categories.name,
  categorySlug: categories.slug,
};

export async function listPublicArticles(opts: { type: ArticleType; categoryId?: string | null; q?: string; limit: number; offset?: number; order?: "featured" | "latest" }) {
  const conds: (SQL | undefined)[] = [publicArticleFilter(opts.type)];
  if (opts.categoryId) conds.push(eq(articles.categoryId, opts.categoryId));
  const q = opts.q?.trim().slice(0, 100);
  if (q) {
    const pat = `%${escapeLike(q)}%`;
    conds.push(or(ilike(articles.title, pat), ilike(articles.excerpt, pat)));
  }
  const where = and(...conds);
  const order = [
    ...(opts.order === "latest" ? [] : [desc(articles.featured)]),
    sql`${articles.publishedAt} desc nulls last`,
    desc(articles.createdAt),
  ];
  const [items, [{ total }]] = await Promise.all([
    db.select(cardColumns).from(articles).leftJoin(categories, eq(categories.id, articles.categoryId)).where(where).orderBy(...order).limit(opts.limit).offset(opts.offset ?? 0),
    db.select({ total: count() }).from(articles).where(where),
  ]);
  return { items, total: Number(total) };
}
export type ArticleCardData = Awaited<ReturnType<typeof listPublicArticles>>["items"][number];

export const getPublicArticle = cache(async (type: ArticleType, slug: string) => {
  if (!slug || slug.length > 200) return null;
  const [row] = await db
    .select({ a: articles, categoryName: categories.name, categorySlug: categories.slug })
    .from(articles)
    .leftJoin(categories, eq(categories.id, articles.categoryId))
    .where(and(publicArticleFilter(type), eq(articles.slug, slug)))
    .limit(1);
  return row ? { ...row.a, categoryName: row.categoryName, categorySlug: row.categorySlug } : null;
});

export async function getArticleTags(articleId: string) {
  return db.select({ name: tags.name, slug: tags.slug }).from(articleTags).innerJoin(tags, eq(tags.id, articleTags.tagId)).where(eq(articleTags.articleId, articleId)).orderBy(asc(tags.name));
}

export async function listRelatedArticles(a: { id: string; type: ArticleType; categoryId: string | null }, limit = 3) {
  const sameCat = a.categoryId ? sql`(${articles.categoryId} = ${a.categoryId}) desc nulls last` : sql`1`;
  return db
    .select(cardColumns)
    .from(articles)
    .leftJoin(categories, eq(categories.id, articles.categoryId))
    .where(and(publicArticleFilter(a.type), ne(articles.id, a.id)))
    .orderBy(sameCat, sql`${articles.publishedAt} desc nulls last`, desc(articles.createdAt))
    .limit(limit);
}

/** Categories of a type that have at least one public article (with counts). */
export const listCategoriesWithCounts = cache(async (type: ArticleType) => {
  const rows = await db
    .select({ id: categories.id, slug: categories.slug, name: categories.name, sortOrder: categories.sortOrder, n: count(articles.id) })
    .from(categories)
    .leftJoin(articles, and(eq(articles.categoryId, categories.id), publicArticleFilter(type)))
    .where(eq(categories.type, type))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  return rows.map((r) => ({ ...r, n: Number(r.n) }));
});

/* ---------------- faq / testimonials / gallery / events ---------------- */

export const listPublishedFaqs = cache(async (limit = 50) =>
  db.select({ id: faqs.id, question: faqs.question, answer: faqs.answer }).from(faqs).where(eq(faqs.status, "published")).orderBy(asc(faqs.sortOrder), asc(faqs.createdAt)).limit(limit),
);

export const listPublicTestimonials = cache(async (limit = 6) =>
  db
    .select({ id: testimonials.id, name: testimonials.name, role: testimonials.role, quote: testimonials.quote, photoUrl: testimonials.photoUrl, rating: testimonials.rating, programName: programs.name })
    .from(testimonials)
    .leftJoin(programs, eq(programs.id, testimonials.programId))
    .where(and(eq(testimonials.status, "published"), eq(testimonials.consentConfirmed, true)))
    .orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt))
    .limit(limit),
);

export const listPublicGallery = cache(async (limit = 12) =>
  db.select().from(galleryItems).where(eq(galleryItems.status, "published")).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.createdAt)).limit(limit),
);

export const listUpcomingEvents = cache(async (limit = 6) =>
  db
    .select()
    .from(events)
    .where(and(eq(events.status, "published"), gte(sql`coalesce(${events.endsAt}, ${events.startsAt})`, now)))
    .orderBy(asc(events.startsAt))
    .limit(limit),
);

/* ---------------- sitemap ---------------- */

export async function listSitemapEntries() {
  const [progs, arts] = await Promise.all([
    db.select({ slug: programs.slug, updatedAt: programs.updatedAt }).from(programs).where(eq(programs.status, "published")),
    db
      .select({ type: articles.type, slug: articles.slug, updatedAt: articles.updatedAt })
      .from(articles)
      .where(or(publicArticleFilter("resource"), publicArticleFilter("news"))),
  ]);
  return { progs, arts };
}
