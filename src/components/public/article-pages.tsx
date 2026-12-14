import Link from "next/link";
import { notFound } from "next/navigation";
import { Search } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { getPage, sp } from "@/lib/pagination";
import { EmptyState, Pagination, Prose } from "@/components/ui/primitives";
import { getPageData, getArticleTags, getPublicArticle, listCategoriesWithCounts, listPublicArticles, listRelatedArticles, listUpcomingEvents, type ArticleType } from "./queries";
import { PageIntro } from "./sections";
import { ArticleCard } from "./cards";
import { Breadcrumbs, Container } from "./ui";
import { CmsImage } from "./cms-image";
import { JsonLd, absoluteUrl, buildMetadata } from "./seo";

const BASE = { resource: "/resources", news: "/news" } as const;
const LABEL = { resource: "Learning Resources", news: "News & Activities" } as const;

export async function articleListMetadata(type: ArticleType) {
  const { page } = await getPageData(type === "news" ? "news" : "resources");
  return buildMetadata({ title: page?.seoTitle || LABEL[type], description: page?.seoDescription, path: BASE[type] });
}

export async function ArticleList({ type, searchParams }: { type: ArticleType; searchParams: Record<string, string | string[] | undefined> }) {
  const base = BASE[type];
  const q = sp(searchParams, "q");
  const cat = sp(searchParams, "category");
  const { page, perPage, offset } = getPage(searchParams, 9);
  const [{ sections }, cats, events] = await Promise.all([getPageData(type === "news" ? "news" : "resources"), listCategoriesWithCounts(type), type === "news" ? listUpcomingEvents(4) : Promise.resolve([])]);
  const active = cats.find((c) => c.slug === cat);
  const { items, total } = await listPublicArticles({ type, q, categoryId: active?.id, limit: perPage, offset });
  const intro = sections.find((x) => x.type === "page_intro");
  const chip = (slug: string | null, label: string, n?: number) => {
    const qs = new URLSearchParams();
    if (slug) qs.set("category", slug);
    if (q) qs.set("q", q);
    const on = (slug ?? "") === (active?.slug ?? "");
    return (
      <Link key={label} href={`${base}${qs.size ? `?${qs}` : ""}`} aria-current={on ? "page" : undefined} className={cn("inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition", on ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong bg-white text-navy-800 hover:border-navy-900")}>
        {label}{n !== undefined && <span className={on ? "text-white/60" : "text-muted"}>{n}</span>}
      </Link>
    );
  };
  return (
    <>
      <PageIntro eyebrow={intro?.eyebrow ?? LABEL[type]} title={intro?.title ?? LABEL[type]} subtitle={intro?.subtitle} />
      <Container className="py-12 lg:py-16">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">{chip(null, "Semua")}{cats.filter((c) => c.n > 0).map((c) => chip(c.slug, c.name, c.n))}</div>
          <form className="relative w-full lg:w-80" role="search">
            {active && <input type="hidden" name="category" value={active.slug} />}
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={q} placeholder="Cari artikel…" aria-label="Cari artikel" className="h-11 w-full rounded-full border border-line-strong bg-white pr-4 pl-11 text-sm focus:border-royal-600 focus:outline-none" />
          </form>
        </div>
        {events.length > 0 && (
          <div className="mt-10 rounded-3xl border border-line bg-white p-6">
            <p className="text-xs font-semibold tracking-[0.2em] text-gold-600 uppercase">Event mendatang</p>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {events.map((e) => <li key={e.id} className="flex gap-4"><span className="font-display text-sm font-bold whitespace-nowrap text-navy-900">{formatDate(e.startsAt, { day: "numeric", month: "short" })}</span><span><span className="font-medium text-navy-900">{e.title}</span>{e.location && <span className="block text-sm text-muted">{e.location}</span>}</span></li>)}
            </ul>
          </div>
        )}
        {items.length ? (
          <div className="mt-12 grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">{items.map((a) => <ArticleCard key={a.id} a={a} base={base} />)}</div>
        ) : (
          <EmptyState className="mt-10" title={q || active ? "Tidak ada artikel yang cocok" : "Belum ada artikel"} description={q || active ? "Coba kata kunci atau kategori lain." : "Konten akan segera hadir."} />
        )}
        <div className="mt-12"><Pagination page={page} perPage={perPage} total={total} basePath={base} params={{ q, category: active?.slug }} unit={base === "/news" ? "berita" : "artikel"} /></div>
      </Container>
    </>
  );
}

export async function articleDetailMetadata(type: ArticleType, slug: string) {
  const a = await getPublicArticle(type, slug);
  if (!a) return {};
  return buildMetadata({ title: a.seoTitle || a.title, description: a.seoDescription || a.excerpt, path: `${BASE[type]}/${a.slug}`, image: a.thumbnailUrl, type: "article", publishedTime: a.publishedAt, modifiedTime: a.updatedAt });
}

export async function ArticleDetail({ type, slug }: { type: ArticleType; slug: string }) {
  const a = await getPublicArticle(type, slug);
  if (!a) notFound();
  const [tags, related] = await Promise.all([getArticleTags(a.id), listRelatedArticles({ id: a.id, type, categoryId: a.categoryId })]);
  const base = BASE[type];
  return (
    <article>
      <JsonLd data={{ "@context": "https://schema.org", "@type": type === "news" ? "NewsArticle" : "Article", headline: a.title, datePublished: a.publishedAt?.toISOString(), dateModified: a.updatedAt.toISOString(), author: { "@type": "Organization", name: a.authorName ?? "NW Global English Academy" }, image: a.thumbnailUrl ? absoluteUrl(a.thumbnailUrl) : undefined, mainEntityOfPage: absoluteUrl(`${base}/${a.slug}`) }} />
      <header className="border-b border-line bg-white">
        <Container className="max-w-4xl py-14 lg:py-20">
          <Breadcrumbs items={[{ label: "Beranda", href: "/" }, { label: LABEL[type], href: base }, { label: a.title }]} />
          {a.categoryName && <p className="mt-8 text-xs font-semibold tracking-[0.2em] text-gold-600 uppercase">{a.categoryName}</p>}
          <h1 className="mt-3 font-display text-4xl leading-tight font-extrabold tracking-tight text-navy-900 sm:text-5xl">{a.title}</h1>
          {a.excerpt && <p className="mt-5 text-lg text-muted">{a.excerpt}</p>}
          <p className="mt-6 text-sm text-muted">{a.authorName ?? "NW Global English"} · {formatDate(a.publishedAt ?? a.createdAt)}</p>
        </Container>
      </header>
      <Container className="max-w-4xl py-12">
        {a.thumbnailUrl && <div className="relative mb-10 aspect-[16/9] overflow-hidden rounded-3xl"><CmsImage src={a.thumbnailUrl} alt="" fill sizes="(min-width:896px) 896px, 100vw" className="object-cover" /></div>}
        <Prose html={a.content} className="mx-auto max-w-[68ch]" />
        {tags.length > 0 && <ul className="mx-auto mt-10 flex max-w-[68ch] flex-wrap gap-2">{tags.map((t) => <li key={t.slug} className="rounded-full bg-sky-50 px-3 py-1 text-sm text-navy-800">#{t.name}</li>)}</ul>}
      </Container>
      {related.length > 0 && (
        <section className="border-t border-line bg-white py-16">
          <Container>
            <h2 className="font-display text-2xl font-bold text-navy-900">Baca juga</h2>
            <div className="mt-8 grid gap-10 md:grid-cols-3">{related.map((r) => <ArticleCard key={r.id} a={r} base={base} />)}</div>
          </Container>
        </section>
      )}
    </article>
  );
}
