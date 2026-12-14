import Link from "next/link";
import { ArrowRight, Check, Plus, Quote } from "lucide-react";
import { cn } from "@/lib/utils";
import { Prose } from "@/components/ui/primitives";
import type { SiteSettings } from "@/lib/settings";
import { CmsIcon } from "./cms-icon";
import { CmsImage } from "./cms-image";
import { anchorId, cta, featureItems, isExternal, num, str, strArr, withWhatsApp, type Cta } from "./cms";
import { ArticleCard, ProgramCard, TutorCard } from "./cards";
import { Container, Eyebrow, SectionHeader, h2Class } from "./ui";
import {
  listPublicArticles,
  listPublicGallery,
  listPublicTestimonials,
  listPublicTutors,
  listPublishedFaqs,
  listPublishedPrograms,
  type PageSection,
} from "./queries";
import { JsonLd, faqJsonLd } from "./seo";

function CtaButton({ c, variant, s }: { c: Cta; variant: "primary" | "secondary" | "light" | "ghost-dark"; s: SiteSettings }) {
  const href = withWhatsApp(c.href, s);
  const cls = cn(
    "inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-[0.95rem] font-semibold transition duration-200",
    variant === "primary" && "bg-navy-900 text-white shadow-soft hover:bg-navy-800",
    variant === "secondary" && "border border-navy-900/20 bg-white text-navy-900 hover:border-navy-900",
    variant === "light" && "bg-gold-500 text-navy-950 hover:bg-gold-300",
    variant === "ghost-dark" && "border border-white/25 text-white hover:bg-white/10",
  );
  const inner = (
    <>
      {c.label}
      <ArrowRight className="size-4" />
    </>
  );
  return isExternal(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
  ) : (
    <Link href={href} className={cls}>{inner}</Link>
  );
}

export async function renderSection(sec: PageSection, s: SiteSettings, first: boolean) {
  const d = (sec.data ?? {}) as Record<string, unknown>;
  const id = anchorId(d.anchor);
  switch (sec.type) {
    case "hero": {
      const p = cta(d.primaryCta);
      const q = cta(d.secondaryCta);
      return (
        <section key={sec.id} className="relative overflow-hidden">
          <Container className="grid items-center gap-12 pt-10 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pt-16 lg:pb-28">
            <div className="animate-fade-up">
              {sec.eyebrow && <Eyebrow>{sec.eyebrow}</Eyebrow>}
              <h1 className="mt-6 font-display text-[2.7rem] leading-[1.02] font-extrabold tracking-[-0.035em] text-navy-900 sm:text-6xl lg:text-[4.4rem]">{sec.title}</h1>
              {sec.subtitle && <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{sec.subtitle}</p>}
              <div className="mt-9 flex flex-wrap gap-3">
                {p && <CtaButton c={p} variant="primary" s={s} />}
                {q && <CtaButton c={q} variant="secondary" s={s} />}
              </div>
              {strArr(d.badges).length > 0 && (
                <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-line pt-6 text-sm font-medium text-navy-800">
                  {strArr(d.badges).map((b) => (
                    <li key={b} className="flex items-center gap-2 whitespace-nowrap"><Check className="size-4 shrink-0 text-gold-600" />{b}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="absolute -top-6 -right-6 h-40 w-40 rounded-full border border-gold-500/40" aria-hidden />
              <div className="absolute -bottom-8 -left-8 h-56 w-56 rounded-full bg-sky-50" aria-hidden />
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] shadow-lift">
                {sec.imageUrl && <CmsImage src={sec.imageUrl} alt={str(d.imageCaption) ?? ""} fill preload={first} sizes="(min-width:1024px) 45vw, 90vw" className="object-cover" />}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent p-6 pt-24">
                  {str(d.imageCaption) && <p className="text-sm font-medium text-white">{str(d.imageCaption)}</p>}
                  <p className="mt-1 text-xs tracking-[0.2em] text-gold-300 uppercase">{s.tagline}</p>
                </div>
              </div>
            </div>
          </Container>
        </section>
      );
    }
    case "highlights":
    case "features": {
      const items = featureItems(d.items);
      const dark = sec.type === "features";
      return (
        <section key={sec.id} id={id} className={cn("scroll-mt-24 py-20 lg:py-28", dark ? "bg-navy-900 text-white" : "bg-white")}>
          <Container>
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} tone={dark ? "dark" : "light"} />
            <ul className={cn("mt-14 flex flex-wrap justify-center gap-4")}>
              {items.map((it, i) => (
                <li key={i} className={cn("w-full rounded-3xl border p-8 sm:w-[calc(50%-0.5rem)]", items.length % 3 === 0 ? "lg:w-[calc(33.333%-0.7rem)]" : items.length % 4 === 0 ? "lg:w-[calc(25%-0.75rem)]" : "lg:w-[calc(25%-0.75rem)] xl:w-[calc(20%-0.8rem)]", dark ? "border-white/10 bg-white/[0.03]" : "border-line bg-paper")}>
                  <CmsIcon name={it.icon} className={cn("size-8", dark ? "text-gold-300" : "text-royal-600")} />
                  <h3 className={cn("mt-6 font-display text-lg font-bold", dark ? "text-white" : "text-navy-900")}>{it.title}</h3>
                  {it.text && <p className={cn("mt-2 text-sm leading-relaxed", dark ? "text-white/65" : "text-muted")}>{it.text}</p>}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      );
    }
    case "about": {
      const c = cta(d.cta);
      return (
        <section key={sec.id} className="py-20 lg:py-28">
          <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="relative aspect-[5/4] overflow-hidden rounded-[2rem] bg-sky-50">
              {sec.imageUrl && <CmsImage src={sec.imageUrl} alt="" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />}
            </div>
            <div>
              {sec.eyebrow && <Eyebrow>{sec.eyebrow}</Eyebrow>}
              <h2 className={cn(h2Class, "mt-5 text-navy-900")}>{sec.title}</h2>
              <Prose html={sec.body} className="mt-6 text-muted" />
              {strArr(d.points).length > 0 && (
                <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                  {strArr(d.points).map((p) => (
                    <li key={p} className="flex items-start gap-3 text-sm font-medium text-navy-900"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gold-100"><Check className="size-3 text-gold-600" /></span>{p}</li>
                  ))}
                </ul>
              )}
              {c && <div className="mt-9"><CtaButton c={c} variant="secondary" s={s} /></div>}
            </div>
          </Container>
        </section>
      );
    }
    case "programs": {
      const progs = await listPublishedPrograms();
      if (!progs.length) return null;
      return (
        <section key={sec.id} id={id ?? "programs"} className="scroll-mt-24 bg-paper py-20 lg:py-28">
          <Container>
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} action={<Link href="/programs" className="text-sm font-semibold text-navy-900 underline-offset-4 hover:underline">Semua program →</Link>} />
            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{progs.map((p, i) => <ProgramCard key={p.id} p={p} index={i} />)}</div>
          </Container>
        </section>
      );
    }
    case "tutors": {
      const ts = await listPublicTutors();
      if (!ts.length) return null;
      return (
        <section key={sec.id} id={id ?? "tutors"} className="scroll-mt-24 py-20 lg:py-28">
          <Container>
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} />
            <div className="mt-14 grid gap-8 lg:grid-cols-2">{ts.map((t) => <TutorCard key={t.id} t={t} />)}</div>
          </Container>
        </section>
      );
    }
    case "resources":
    case "news": {
      const type = sec.type === "news" ? "news" : "resource";
      const { items } = await listPublicArticles({ type, limit: num(d.limit) ?? 3, order: "latest" });
      if (!items.length) return null;
      const base = type === "news" ? "/news" : "/resources";
      return (
        <section key={sec.id} id={id} className={cn("py-20 lg:py-28", type === "resource" ? "bg-white" : "bg-paper")}>
          <Container>
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} action={<Link href={base} className="text-sm font-semibold text-navy-900 underline-offset-4 hover:underline">Lihat semua →</Link>} />
            <div className="mt-14 grid gap-10 md:grid-cols-3">{items.map((a) => <ArticleCard key={a.id} a={a} base={base} />)}</div>
          </Container>
        </section>
      );
    }
    case "testimonials": {
      const ts = await listPublicTestimonials();
      if (!ts.length) return null;
      return (
        <section key={sec.id} className="py-20 lg:py-28">
          <Container>
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} />
            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {ts.map((t) => (
                <figure key={t.id} className="flex flex-col rounded-3xl border border-line bg-white p-8">
                  <Quote className="size-7 text-gold-500" />
                  <blockquote className="mt-4 flex-1 leading-relaxed text-navy-900">{t.quote}</blockquote>
                  <figcaption className="mt-6 text-sm"><span className="font-semibold text-navy-900">{t.name}</span>{t.role && <span className="text-muted"> · {t.role}</span>}</figcaption>
                </figure>
              ))}
            </div>
          </Container>
        </section>
      );
    }
    case "faq": {
      const faqs = await listPublishedFaqs(num(d.limit) ?? 8);
      if (!faqs.length) return null;
      return (
        <section key={sec.id} id={id ?? "faq"} className="scroll-mt-24 bg-white py-20 lg:py-28">
          <JsonLd data={faqJsonLd(faqs)} />
          <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} layout="stack" />
            <div className="divide-y divide-line border-y border-line">
              {faqs.map((f) => (
                <details key={f.id} className="group py-1">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 font-display text-[1.05rem] font-semibold text-navy-900 [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <Plus className="size-5 shrink-0 text-gold-600 transition group-open:rotate-45" />
                  </summary>
                  <p className="pb-5 leading-relaxed text-muted">{f.answer}</p>
                </details>
              ))}
            </div>
          </Container>
        </section>
      );
    }
    case "cta": {
      const p = cta(d.primaryCta);
      const q = cta(d.secondaryCta);
      return (
        <section key={sec.id} className="px-4 py-12 sm:px-6 lg:py-20">
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-navy-900 px-6 py-16 text-center sm:px-12 lg:py-24">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgb(49_95_202/0.45),transparent_45%),radial-gradient(circle_at_85%_90%,rgb(216_170_85/0.3),transparent_45%)]" aria-hidden />
            <div className="relative">
              <h2 className="mx-auto max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight text-white sm:text-5xl">{sec.title}</h2>
              {sec.subtitle && <p className="mx-auto mt-5 max-w-2xl text-lg text-white/70">{sec.subtitle}</p>}
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                {p && <CtaButton c={p} variant="light" s={s} />}
                {q && <CtaButton c={q} variant="ghost-dark" s={s} />}
              </div>
            </div>
          </div>
        </section>
      );
    }
    case "page_intro":
      return <PageIntro key={sec.id} eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} imageUrl={sec.imageUrl} />;
    case "rich_text":
      return (
        <section key={sec.id} className="py-16 lg:py-20">
          <Container className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <h2 className={cn(h2Class, "text-navy-900")}>{sec.title}</h2>
            <Prose html={sec.body} />
          </Container>
        </section>
      );
    case "vision_mission":
      return (
        <section key={sec.id} className="bg-navy-900 py-20 text-white lg:py-28">
          <Container className="grid gap-12 lg:grid-cols-2">
            <div>
              <Eyebrow tone="dark">Visi</Eyebrow>
              <p className="mt-6 font-display text-3xl leading-snug font-bold sm:text-4xl">{str(d.vision)}</p>
            </div>
            <div>
              <Eyebrow tone="dark">Misi</Eyebrow>
              <ol className="mt-6 space-y-5">
                {strArr(d.mission).map((m, i) => (
                  <li key={i} className="flex gap-5 border-b border-white/10 pb-5"><span className="font-display text-sm font-bold text-gold-300">{String(i + 1).padStart(2, "0")}</span><span className="text-white/80">{m}</span></li>
                ))}
              </ol>
            </div>
          </Container>
        </section>
      );
    case "gallery": {
      const g = await listPublicGallery(num(d.limit) ?? 12);
      if (!g.length) return null;
      return (
        <section key={sec.id} className="py-20">
          <Container>
            <SectionHeader eyebrow={sec.eyebrow} title={sec.title} subtitle={sec.subtitle} />
            <div className="mt-12 columns-2 gap-4 md:columns-3">
              {g.map((x) => (
                <figure key={x.id} className="mb-4 break-inside-avoid overflow-hidden rounded-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.imageUrl} alt={x.title} loading="lazy" className="w-full" />
                  {x.caption && <figcaption className="bg-white p-3 text-xs text-muted">{x.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </Container>
        </section>
      );
    }
    default:
      return null;
  }
}

export function PageIntro({ eyebrow, title, subtitle, imageUrl, children }: { eyebrow?: string | null; title?: string | null; subtitle?: string | null; imageUrl?: string | null; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-white">
      <Container className={cn("py-16 lg:py-24", imageUrl && "grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]")}>
        <div className="animate-fade-up">
          {children}
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          <h1 className="mt-5 max-w-4xl font-display text-[2.4rem] leading-[1.05] font-extrabold tracking-[-0.03em] text-navy-900 sm:text-6xl">{title}</h1>
          {subtitle && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{subtitle}</p>}
        </div>
        {imageUrl && (
          <div className="relative hidden aspect-square overflow-hidden rounded-full border-8 border-sky-50 lg:block">
            <CmsImage src={imageUrl} alt="" fill sizes="35vw" className="object-cover" />
          </div>
        )}
      </Container>
    </section>
  );
}
