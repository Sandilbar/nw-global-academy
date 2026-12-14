import "server-only";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { ExternalLink, Eye, FileText, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { db } from "@/db";
import { articleTags, articles, categories, tags } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { formatDate, formatDateTime, toDateTimeLocal } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm";
import { Badge, Card, EmptyState, PageHeader, Pagination, Prose, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { FilterBar } from "../filter-bar";
import { statusOptions } from "../options";
import { UUID_RE, likeTerm } from "../server";
import { deleteArticle, saveArticle } from "./actions";
import { ArticleForm } from "./article-form";
import { ARTICLE_CONFIG, ARTICLE_STATUSES, type ArticleType } from "./config";

type SP = Record<string, string | string[] | undefined>;

async function categoryOptions(type: ArticleType) {
  const rows = await db.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.type, type)).orderBy(asc(categories.sortOrder), asc(categories.name));
  return rows.map((c) => ({ value: c.id, label: c.name }));
}

/** Public URL if the article is currently visible on the website. */
function liveUrl(type: ArticleType, a: { slug: string; status: string; publishedAt: Date | null }) {
  const visible = (a.status === "published" || a.status === "scheduled") && !!a.publishedAt && a.publishedAt <= new Date();
  return visible ? `${ARTICLE_CONFIG[type].publicBase}/${a.slug}` : null;
}

export async function ArticleListPage({ type, searchParams }: { type: ArticleType; searchParams: SP }) {
  const cfg = ARTICLE_CONFIG[type];
  const q = sp(searchParams, "q");
  const status = sp(searchParams, "status");
  const category = sp(searchParams, "category");
  const { page, perPage, offset } = getPage(searchParams, 20);
  const where = and(
    eq(articles.type, type),
    q ? or(ilike(articles.title, likeTerm(q)), ilike(articles.excerpt, likeTerm(q)), ilike(articles.slug, likeTerm(q))) : undefined,
    (ARTICLE_STATUSES as readonly string[]).includes(status) ? eq(articles.status, status as (typeof ARTICLE_STATUSES)[number]) : undefined,
    category === "none" ? sql`${articles.categoryId} is null` : UUID_RE.test(category) ? eq(articles.categoryId, category) : undefined,
  );
  const [rows, [{ n }], cats] = await Promise.all([
    db
      .select({
        id: articles.id,
        title: articles.title,
        slug: articles.slug,
        status: articles.status,
        publishedAt: articles.publishedAt,
        updatedAt: articles.updatedAt,
        featured: articles.featured,
        authorName: articles.authorName,
        category: categories.name,
      })
      .from(articles)
      .leftJoin(categories, eq(categories.id, articles.categoryId))
      .where(where)
      .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
      .limit(perPage)
      .offset(offset),
    db.select({ n: count() }).from(articles).where(where),
    categoryOptions(type),
  ]);
  const total = Number(n);

  return (
    <div>
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        breadcrumb={[{ label: "Website" }, { label: cfg.title }]}
        actions={
          <ButtonLink href={`${cfg.basePath}/new`}>
            <Plus className="size-4" /> Tulis {cfg.singular}
          </ButtonLink>
        }
      />
      <Card>
        <FilterBar
          basePath={cfg.basePath}
          values={{ q, status, category }}
          fields={[
            { type: "search", name: "q", placeholder: "Cari judul, ringkasan, atau slug…" },
            { type: "select", name: "status", label: "Status", options: statusOptions(...ARTICLE_STATUSES) },
            { type: "select", name: "category", label: "Kategori", options: [{ value: "none", label: "Tanpa kategori" }, ...cats] },
          ]}
        />
        {rows.length === 0 ? (
          <EmptyState
            icon={<FileText className="size-5" />}
            title={q || status || category ? "Tidak ada hasil" : `Belum ada ${cfg.singular}`}
            description={q || status || category ? "Coba ubah kata kunci atau filter." : `Mulai tulis ${cfg.singular} pertama untuk website.`}
            action={
              !(q || status || category) && (
                <ButtonLink href={`${cfg.basePath}/new`}>
                  <Plus className="size-4" /> Tulis {cfg.singular}
                </ButtonLink>
              )
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Judul</Th>
                <Th>Kategori</Th>
                <Th>Status</Th>
                <Th>Terbit</Th>
                <Th>Diperbarui</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const live = liveUrl(type, a);
                return (
                  <tr key={a.id} className="hover:bg-paper/60">
                    <Td className="max-w-md">
                      <Link href={`${cfg.basePath}/${a.id}`} className="font-medium text-navy-900 hover:text-royal-600">
                        {a.featured && <Star className="mr-1 inline size-3.5 fill-gold-500 text-gold-500" aria-label="Unggulan" />}
                        {a.title}
                      </Link>
                      <p className="truncate text-xs text-muted">
                        /{a.slug}
                        {a.authorName ? ` · ${a.authorName}` : ""}
                      </p>
                    </Td>
                    <Td>{a.category ? <Badge tone="navy">{a.category}</Badge> : <span className="text-muted">—</span>}</Td>
                    <Td>
                      <StatusBadge status={a.status} />
                      {a.status === "published" && a.publishedAt && a.publishedAt > new Date() && <p className="mt-1 text-xs text-muted">tampil mulai tanggal terbit</p>}
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{a.publishedAt ? formatDateTime(a.publishedAt) : "—"}</Td>
                    <Td className="whitespace-nowrap text-muted">{formatDate(a.updatedAt)}</Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <ButtonLink href={live ?? `${cfg.basePath}/${a.id}/preview`} external={!!live} variant="ghost" size="sm" className="w-9 px-0" title={live ? "Lihat di website" : "Preview"} aria-label="Preview">
                          {live ? <ExternalLink className="size-4" /> : <Eye className="size-4" />}
                        </ButtonLink>
                        <ButtonLink href={`${cfg.basePath}/${a.id}`} variant="ghost" size="sm" className="w-9 px-0" title="Edit" aria-label="Edit">
                          <Pencil className="size-4" />
                        </ButtonLink>
                        <ConfirmAction
                          action={deleteArticle.bind(null, type, a.id)}
                          label={<span className="sr-only">Hapus</span>}
                          icon={<Trash2 className="size-4 text-danger-600" />}
                          className="w-9 px-0"
                          title={`Hapus ${cfg.singular}?`}
                          description={`“${a.title}” akan dihapus permanen dari website. Tindakan ini tidak dapat dibatalkan.`}
                          confirmLabel="Hapus"
                        />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <Pagination page={page} perPage={perPage} total={total} basePath={cfg.basePath} params={{ q, status, category }} />
      </Card>
    </div>
  );
}

async function loadArticle(type: ArticleType, id: string) {
  if (!UUID_RE.test(id)) notFound();
  const [a] = await db.select().from(articles).where(and(eq(articles.id, id), eq(articles.type, type))).limit(1);
  if (!a) notFound();
  const tagRows = await db.select({ name: tags.name }).from(articleTags).innerJoin(tags, eq(tags.id, articleTags.tagId)).where(eq(articleTags.articleId, id)).orderBy(asc(tags.name));
  return { a, tagNames: tagRows.map((t) => t.name) };
}

export async function ArticleEditPage({ type, id, me }: { type: ArticleType; id: string | null; me: SessionUser }) {
  const cfg = ARTICLE_CONFIG[type];
  const cats = await categoryOptions(type);
  const loaded = id ? await loadArticle(type, id) : null;
  const a = loaded?.a;
  const live = a ? liveUrl(type, a) : null;
  return (
    <div>
      <PageHeader
        title={a ? `Edit ${cfg.singular}` : `Tulis ${cfg.singular} baru`}
        description={a ? a.title : cfg.description}
        breadcrumb={[{ label: cfg.title, href: cfg.basePath }, { label: a ? "Edit" : "Baru" }]}
        actions={
          a && (
            <>
              <ButtonLink href={`${cfg.basePath}/${a.id}/preview`} variant="secondary">
                <Eye className="size-4" /> Preview
              </ButtonLink>
              {live && (
                <ButtonLink href={live} external variant="ghost">
                  <ExternalLink className="size-4" /> Lihat di website
                </ButtonLink>
              )}
              <ConfirmAction
                action={deleteArticle.bind(null, type, a.id)}
                label="Hapus"
                icon={<Trash2 className="size-4" />}
                size="md"
                className="text-danger-600"
                title={`Hapus ${cfg.singular}?`}
                description={`“${a.title}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
                confirmLabel="Hapus"
                redirectTo={cfg.basePath}
              />
            </>
          )
        }
      />
      <ArticleForm
        type={type}
        categories={cats}
        action={saveArticle.bind(null, type, a?.id ?? null)}
        value={{
          id: a?.id ?? null,
          title: a?.title ?? "",
          slug: a?.slug ?? "",
          excerpt: a?.excerpt ?? "",
          content: a?.content ?? "",
          thumbnailUrl: a?.thumbnailUrl ?? null,
          categoryId: a?.categoryId ?? "",
          tags: loaded?.tagNames.join(", ") ?? "",
          authorName: a ? (a.authorName ?? "") : me.name,
          status: a?.status ?? "draft",
          publishedAt: toDateTimeLocal(a?.publishedAt ?? null),
          featured: a?.featured ?? false,
          seoTitle: a?.seoTitle ?? "",
          seoDescription: a?.seoDescription ?? "",
        }}
      />
    </div>
  );
}

export async function ArticlePreviewPage({ type, id }: { type: ArticleType; id: string }) {
  const cfg = ARTICLE_CONFIG[type];
  const { a, tagNames } = await loadArticle(type, id);
  const [cat] = a.categoryId ? await db.select({ name: categories.name }).from(categories).where(eq(categories.id, a.categoryId)).limit(1) : [];
  const live = liveUrl(type, a);
  return (
    <div>
      <PageHeader
        title="Preview"
        description="Tampilan isi artikel sebelum/ sesudah terbit (tampilan akhir mengikuti desain website)."
        breadcrumb={[{ label: cfg.title, href: cfg.basePath }, { label: a.title, href: `${cfg.basePath}/${a.id}` }, { label: "Preview" }]}
        actions={
          <>
            <ButtonLink href={`${cfg.basePath}/${a.id}`} variant="secondary">
              <Pencil className="size-4" /> Edit
            </ButtonLink>
            {live && (
              <ButtonLink href={live} external variant="ghost">
                <ExternalLink className="size-4" /> Lihat di website
              </ButtonLink>
            )}
          </>
        }
      />
      {!live && (
        <div className="mb-4 rounded-lg border border-warning-600/30 bg-warning-50 p-4 text-sm text-warning-600">
          Artikel ini belum tampil di website (status: <StatusBadge status={a.status} />
          {a.publishedAt ? `, terbit ${formatDateTime(a.publishedAt)}` : ""}).
        </div>
      )}
      <Card className="mx-auto max-w-3xl overflow-hidden">
        {a.thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.thumbnailUrl} alt="" className="aspect-[16/9] w-full object-cover" />
        )}
        <article className="p-6 sm:p-10">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            {cat && <Badge tone="gold">{cat.name}</Badge>}
            <span>{a.publishedAt ? formatDate(a.publishedAt) : "Belum terbit"}</span>
            {a.authorName && <span>· {a.authorName}</span>}
          </div>
          <h1 className="text-3xl font-bold text-navy-900 sm:text-4xl">{a.title}</h1>
          {a.excerpt && <p className="mt-4 text-lg text-muted">{a.excerpt}</p>}
          <Prose html={a.content} className="mt-8" />
          {tagNames.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-6">
              {tagNames.map((t) => (
                <Badge key={t}>#{t}</Badge>
              ))}
            </div>
          )}
        </article>
      </Card>
    </div>
  );
}
