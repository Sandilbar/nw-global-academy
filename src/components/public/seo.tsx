import "server-only";
import type { Metadata } from "next";
import { getSettings, type SiteSettings } from "@/lib/settings";
import { appUrl } from "@/lib/env";
import { safeHttpUrl } from "./cms";

export function absoluteUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/") && !path.startsWith("//")) return appUrl() + path;
  return undefined;
}

/** Renders JSON-LD safely (escapes "<" to prevent script breakout). */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export async function buildMetadata(o: {
  title?: string | null;
  description?: string | null;
  path: string;
  image?: string | null;
  type?: "website" | "article";
  absoluteTitle?: boolean;
  publishedTime?: Date | null;
  modifiedTime?: Date | null;
  noindex?: boolean;
}): Promise<Metadata> {
  const s = await getSettings();
  const title = o.title?.trim() || s.seoTitle || s.siteName;
  const description = (o.description?.trim() || s.seoDescription || s.description || "").slice(0, 300);
  const image = o.image || s.ogImageUrl || s.logoUrl || null;
  const fullTitle = o.absoluteTitle ? title : `${title} · ${s.siteName}`;
  const images = image ? [{ url: image, alt: title }] : undefined;
  const base = { url: o.path, siteName: s.siteName, title: fullTitle, description, locale: "id_ID", images };
  return {
    title: o.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: o.path },
    openGraph:
      o.type === "article"
        ? { ...base, type: "article", publishedTime: o.publishedTime?.toISOString(), modifiedTime: o.modifiedTime?.toISOString() }
        : { ...base, type: "website" },
    twitter: { card: image ? "summary_large_image" : "summary", title: fullTitle, description, images: image ? [image] : undefined },
    robots: o.noindex ? { index: false, follow: true } : undefined,
  };
}

export function socialLinks(s: SiteSettings) {
  return (
    [
      ["instagram", "Instagram", s.instagramUrl],
      ["facebook", "Facebook", s.facebookUrl],
      ["tiktok", "TikTok", s.tiktokUrl],
      ["youtube", "YouTube", s.youtubeUrl],
    ] as const
  )
    .map(([platform, label, url]) => ({ platform, label, url: safeHttpUrl(url) }))
    .filter((x): x is { platform: (typeof x)["platform"]; label: (typeof x)["label"]; url: string } => !!x.url);
}

export function organizationJsonLd(s: SiteSettings) {
  const url = appUrl();
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": `${url}/#organization`,
    name: s.siteName,
    alternateName: s.shortName || undefined,
    url,
    logo: absoluteUrl(s.logoUrl),
    image: absoluteUrl(s.ogImageUrl),
    description: s.description || undefined,
    slogan: s.tagline || undefined,
    email: s.email || undefined,
    telephone: s.phone || (s.whatsappNumber ? `+${s.whatsappNumber.replace(/\D/g, "")}` : undefined),
    address: s.address ? { "@type": "PostalAddress", streetAddress: s.address } : undefined,
    sameAs: socialLinks(s).map((x) => x.url),
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  };
}

export function breadcrumbJsonLd(items: { label: string; href?: string }[], currentPath: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.label, item: absoluteUrl(b.href ?? currentPath) })),
  };
}
