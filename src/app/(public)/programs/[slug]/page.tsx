import { notFound } from "next/navigation";
import { Check, Clock, Layers, Users, Wallet, CalendarCheck } from "lucide-react";
import { getSettings, whatsappLink } from "@/lib/settings";
import { getPublishedProgram } from "@/components/public/queries";
import { PageIntro } from "@/components/public/sections";
import { Breadcrumbs, Container, Eyebrow } from "@/components/public/ui";
import { CmsImage } from "@/components/public/cms-image";
import { buildMetadata, JsonLd, absoluteUrl, faqJsonLd } from "@/components/public/seo";
import { Prose } from "@/components/ui/primitives";
import type { FaqItem } from "@/db/schema";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P) {
  const p = await getPublishedProgram((await params).slug);
  if (!p) return {};
  return buildMetadata({ title: p.seoTitle || p.name, description: p.seoDescription || p.shortDescription, path: `/programs/${p.slug}`, image: p.imageUrl });
}

export default async function ProgramDetail({ params }: P) {
  const [p, s] = await Promise.all([getPublishedProgram((await params).slug), getSettings()]);
  if (!p) notFound();
  const faq = (p.faq ?? []) as FaqItem[];
  const wa = whatsappLink(s, `Halo NW Global English Academy, saya ingin konsultasi tentang ${p.name}.`);
  const facts = [
    [Users, "Target peserta", p.targetAudience],
    [Clock, "Durasi", p.duration],
    [CalendarCheck, "Pertemuan", p.meetings],
    [Layers, "Level", p.levels.map((l) => l.name).join(", ") || p.levelInfo],
    [Wallet, "Biaya", p.priceLabel],
  ] as const;
  const block = (title: string, html: string | null) =>
    html ? (
      <section className="border-t border-line pt-10">
        <h2 className="font-display text-2xl font-bold text-navy-900">{title}</h2>
        <Prose html={html} className="mt-4" />
      </section>
    ) : null;
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Course", name: p.name, description: p.shortDescription, provider: { "@type": "EducationalOrganization", name: s.siteName, url: absoluteUrl("/") } }} />
      {faq.length > 0 && <JsonLd data={faqJsonLd(faq.map((f) => ({ question: f.q, answer: f.a })))} />}
      <PageIntro eyebrow={p.category} title={p.name} subtitle={p.tagline}>
        <Breadcrumbs className="mb-8" items={[{ label: "Beranda", href: "/" }, { label: "Program", href: "/programs" }, { label: p.name }]} />
      </PageIntro>
      <Container className="grid gap-12 py-16 lg:grid-cols-[1fr_22rem] lg:py-20">
        <div className="min-w-0 space-y-10">
          {p.imageUrl && <div className="relative aspect-[16/9] overflow-hidden rounded-3xl"><CmsImage src={p.imageUrl} alt={p.name} fill sizes="(min-width:1024px) 60vw, 100vw" className="object-cover" /></div>}
          <section>
            <Eyebrow>Tentang program</Eyebrow>
            <Prose html={p.description} className="mt-5" />
          </section>
          {p.learningOutcomes.length > 0 && (
            <section className="border-t border-line pt-10">
              <h2 className="font-display text-2xl font-bold text-navy-900">Yang akan dipelajari</h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">{p.learningOutcomes.map((o) => <li key={o} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-gold-600" />{o}</li>)}</ul>
            </section>
          )}
          {block("Kurikulum", p.curriculum)}
          {block("Metode pembelajaran", p.learningMethods)}
          {block("Assessment", p.assessmentInfo)}
          {p.facilities.length > 0 && (
            <section className="border-t border-line pt-10">
              <h2 className="font-display text-2xl font-bold text-navy-900">Fasilitas</h2>
              <ul className="mt-5 flex flex-wrap gap-2">{p.facilities.map((f) => <li key={f} className="rounded-full border border-line bg-white px-4 py-2 text-sm">{f}</li>)}</ul>
            </section>
          )}
          {faq.length > 0 && (
            <section className="border-t border-line pt-10">
              <h2 className="font-display text-2xl font-bold text-navy-900">FAQ</h2>
              <div className="mt-4 divide-y divide-line">{faq.map((f, i) => <details key={i} className="py-4"><summary className="cursor-pointer font-semibold text-navy-900">{f.q}</summary><p className="mt-2 text-muted">{f.a}</p></details>)}</div>
            </section>
          )}
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-line bg-white p-7 shadow-soft">
            <dl className="space-y-5">
              {facts.filter(([, , v]) => v).map(([Icon, k, v]) => (
                <div key={k} className="flex gap-4"><Icon className="mt-0.5 size-5 shrink-0 text-royal-600" /><div><dt className="text-xs tracking-wider text-muted uppercase">{k}</dt><dd className="mt-0.5 font-medium text-navy-900">{v}</dd></div></div>
              ))}
            </dl>
            {p.registrationInfo && <p className="mt-6 border-t border-line pt-5 text-sm text-muted">{p.registrationInfo}</p>}
            <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-6 flex h-12 items-center justify-center rounded-full bg-navy-900 font-semibold text-white hover:bg-navy-800">Konsultasi gratis</a>
          </div>
        </aside>
      </Container>
    </>
  );
}
