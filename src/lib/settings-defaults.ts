/** Client-safe settings types & defaults (no DB access). */
/** All website settings with defaults. Stored as key/value rows in website_settings. */
export type SiteSettings = {
  siteName: string;
  shortName: string;
  tagline: string;
  description: string;
  logoUrl: string;
  faviconUrl: string;
  whatsappNumber: string; // international format without +, e.g. 628216016003
  whatsappDisplay: string; // e.g. +62 821-6016-003
  whatsappMessage: string; // default prefilled message
  email: string;
  phone: string;
  address: string;
  mapsEmbedUrl: string;
  mapsLinkUrl: string;
  operatingHours: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  footerAbout: string;
  copyrightText: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string;
  defaultLanguage: string;
  defaultClassCapacity: number;
  studentPortalEnabled: boolean;
};

export const SETTINGS_DEFAULTS: SiteSettings = {
  siteName: "NW Global English Academy",
  shortName: "NW Global English",
  tagline: "Learn English. Expand Your World.",
  description:
    "Lembaga kursus bahasa Inggris dengan kelas kecil, tutor berpengalaman pendidikan internasional, dan materi pembelajaran yang terstruktur.",
  logoUrl: "/images/brand/logo.jpg",
  faviconUrl: "/images/brand/logo.jpg",
  whatsappNumber: "628216016003",
  whatsappDisplay: "+62 821-6016-003",
  whatsappMessage: "Halo NW Global English Academy, saya ingin bertanya tentang program kursus.",
  email: "",
  phone: "",
  address: "Jl. Tambang C, Lorong 4, Wonorejo Timur, Mangkutana",
  mapsEmbedUrl: "",
  mapsLinkUrl: "",
  operatingHours: "",
  instagramUrl: "",
  facebookUrl: "",
  tiktokUrl: "",
  youtubeUrl: "",
  footerAbout:
    "Kursus bahasa Inggris dengan kelas kecil maksimal 5 siswa, tutor berpengalaman pendidikan internasional, dan pembelajaran yang terstruktur.",
  copyrightText: "NW Global English Academy. All rights reserved.",
  seoTitle: "NW Global English Academy — Learn English. Expand Your World.",
  seoDescription:
    "Kursus bahasa Inggris untuk anak, remaja, dan persiapan TOEFL/IELTS di Mangkutana. Kelas kecil, tutor berpengalaman internasional, materi terstruktur.",
  ogImageUrl: "/images/brand/hero-tutor.jpg",
  defaultLanguage: "id",
  defaultClassCapacity: 5,
  studentPortalEnabled: true,
};

export function whatsappLink(s: Pick<SiteSettings, "whatsappNumber" | "whatsappMessage">, message?: string) {
  const text = encodeURIComponent(message ?? s.whatsappMessage);
  return `https://wa.me/${s.whatsappNumber.replace(/\D/g, "")}${text ? `?text=${text}` : ""}`;
}
