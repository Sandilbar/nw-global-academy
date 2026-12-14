/** Client-safe option lists & labels shared by CMS admin screens. */

export type Opt = { value: string; label: string };

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  scheduled: "Terjadwal",
  archived: "Diarsipkan",
};
export const statusOptions = (...values: string[]): Opt[] => values.map((v) => ({ value: v, label: STATUS_LABEL[v] ?? v }));

/** Public URL of each CMS page key. */
export const PAGE_PATHS: Record<string, string> = {
  home: "/",
  about: "/about",
  contact: "/contact",
  programs: "/programs",
  resources: "/resources",
  news: "/news",
};

export const SECTION_TYPE_LABEL: Record<string, string> = {
  hero: "Hero",
  highlights: "Keunggulan",
  features: "Fitur / poin",
  about: "Tentang",
  programs: "Daftar program",
  tutors: "Daftar tutor",
  resources: "Learning resources",
  news: "Berita",
  testimonials: "Testimoni",
  faq: "FAQ",
  gallery: "Galeri",
  cta: "Call to action",
  page_intro: "Intro halaman",
  rich_text: "Teks bebas",
  vision_mission: "Visi & misi",
};

export const NAV_LOCATIONS: Opt[] = [
  { value: "header", label: "Menu utama (header)" },
  { value: "footer_explore", label: "Footer — Jelajahi" },
];

export const FAQ_CATEGORIES: Opt[] = [
  { value: "umum", label: "Umum" },
  { value: "program", label: "Program" },
  { value: "biaya", label: "Biaya" },
  { value: "jadwal", label: "Jadwal" },
  { value: "level", label: "Level" },
  { value: "materi", label: "Materi" },
  { value: "sertifikat", label: "Sertifikat" },
  { value: "pendaftaran", label: "Pendaftaran" },
  { value: "portal", label: "Student Portal" },
];

export const ANNOUNCEMENT_SCOPES: Opt[] = [
  { value: "site_bar", label: "Bar pengumuman website" },
  { value: "all_students", label: "Semua siswa" },
  { value: "program", label: "Siswa program tertentu" },
  { value: "class", label: "Siswa kelas tertentu" },
];

export const ANNOUNCEMENT_KINDS: Opt[] = [
  { value: "info", label: "Informasi" },
  { value: "schedule_change", label: "Perubahan jadwal" },
  { value: "event", label: "Event" },
  { value: "urgent", label: "Penting / mendesak" },
];

export const MEDIA_CATEGORIES: Opt[] = [
  { value: "image", label: "Gambar" },
  { value: "pdf", label: "PDF" },
  { value: "document", label: "Dokumen" },
  { value: "presentation", label: "Presentasi" },
  { value: "worksheet", label: "Worksheet" },
  { value: "audio", label: "Audio" },
  { value: "video", label: "Video" },
  { value: "other", label: "Lainnya" },
];

export const INQUIRY_STATUS: Opt[] = [
  { value: "new", label: "Baru" },
  { value: "in_progress", label: "Diproses" },
  { value: "closed", label: "Selesai" },
];

export const labelOf = (opts: Opt[], v: string | null | undefined) => opts.find((o) => o.value === v)?.label ?? v ?? "—";
