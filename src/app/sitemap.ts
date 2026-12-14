import type { MetadataRoute } from "next";
import { listSitemapEntries } from "@/components/public/queries";
import { appUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const { progs, arts } = await listSitemapEntries();
  const statics = ["", "/about", "/programs", "/resources", "/news", "/contact"].map((p) => ({ url: base + p, changeFrequency: "weekly" as const, priority: p ? 0.8 : 1 }));
  return [
    ...statics,
    ...progs.map((p) => ({ url: `${base}/programs/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
    ...arts.map((a) => ({ url: `${base}/${a.type === "news" ? "news" : "resources"}/${a.slug}`, lastModified: a.updatedAt, priority: 0.6 })),
  ];
}
