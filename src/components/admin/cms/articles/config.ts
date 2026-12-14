/** Client-safe configuration for the two article types sharing one admin module. */
export type ArticleType = "resource" | "news";

export const ARTICLE_CONFIG: Record<ArticleType, { title: string; singular: string; basePath: string; publicBase: string; description: string }> = {
  resource: {
    title: "Learning Resources",
    singular: "artikel",
    basePath: "/admin/articles",
    publicBase: "/resources",
    description: "Artikel belajar gratis di halaman Learning Resources: tips vocabulary, grammar, IELTS, TOEFL, dan lainnya.",
  },
  news: {
    title: "Berita & Kegiatan",
    singular: "berita",
    basePath: "/admin/news",
    publicBase: "/news",
    description: "Kabar kegiatan, event, workshop, prestasi, dan pengumuman lembaga.",
  },
};

export const ARTICLE_STATUSES = ["draft", "published", "scheduled", "archived"] as const;
