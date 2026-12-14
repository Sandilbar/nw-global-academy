/** Page-section field map (ARCHITECTURE §5.1). Client-safe: used by the editor and by server validation. */

export type SectionField =
  | "eyebrow"
  | "title"
  | "subtitle"
  | "body"
  | "image"
  | "primaryCta"
  | "secondaryCta"
  | "badges"
  | "imageCaption"
  | "items"
  | "anchor"
  | "points"
  | "cta"
  | "limit"
  | "vision"
  | "mission"
  | "raw";

const LIST: SectionField[] = ["eyebrow", "title", "subtitle", "limit", "anchor"];

export const SECTION_FIELDS: Record<string, SectionField[]> = {
  hero: ["eyebrow", "title", "subtitle", "image", "imageCaption", "primaryCta", "secondaryCta", "badges"],
  highlights: ["eyebrow", "title", "subtitle", "items", "anchor"],
  features: ["eyebrow", "title", "subtitle", "items", "anchor"],
  about: ["eyebrow", "title", "body", "image", "points", "cta"],
  programs: LIST,
  tutors: LIST,
  resources: LIST,
  news: LIST,
  testimonials: LIST,
  faq: LIST,
  gallery: LIST,
  cta: ["title", "subtitle", "primaryCta", "secondaryCta"],
  page_intro: ["eyebrow", "title", "subtitle", "image"],
  rich_text: ["title", "body"],
  vision_mission: ["title", "vision", "mission"],
};

/** Unknown types get the common columns + a raw JSON editor for `data`. */
export const FALLBACK_FIELDS: SectionField[] = ["eyebrow", "title", "subtitle", "body", "image", "raw"];

export const fieldsFor = (type: string): SectionField[] => SECTION_FIELDS[type] ?? FALLBACK_FIELDS;

/** Keys inside `page_sections.data` that the structured editor owns (others are preserved untouched). */
export const DATA_KEYS = ["primaryCta", "secondaryCta", "badges", "imageCaption", "items", "anchor", "points", "cta", "limit", "vision", "mission"] as const;
export type DataKey = (typeof DATA_KEYS)[number];

export const LIST_TYPE_SOURCE: Record<string, string> = {
  programs: "Program yang berstatus Published (menu Program).",
  tutors: "Tutor aktif yang ditampilkan di website (menu Tutor).",
  resources: "Learning Resources yang sudah terbit (menu Learning Resources).",
  news: "Berita & Kegiatan yang sudah terbit (menu Berita & Kegiatan).",
  testimonials: "Testimoni Published dengan persetujuan (menu Testimoni).",
  faq: "FAQ berstatus Published (menu FAQ).",
  gallery: "Foto galeri berstatus Published (menu Galeri).",
};

/** Curated lucide icon names suggested in the items editor (any lucide icon name is accepted). */
export const ICON_SUGGESTIONS = [
  "Users", "GraduationCap", "BookOpen", "BookOpenCheck", "Library", "School", "TrendingUp", "LineChart", "Globe2", "Languages",
  "MessagesSquare", "MessageCircle", "Mic", "Headphones", "PenLine", "NotebookPen", "ClipboardCheck", "ListChecks", "HeartHandshake",
  "Handshake", "Award", "Medal", "Trophy", "BadgeCheck", "ShieldCheck", "Target", "Compass", "Lightbulb", "Brain", "Puzzle",
  "Gamepad2", "Music", "Smile", "Heart", "Sparkles", "Star", "Rocket", "Plane", "Briefcase", "Laptop", "Video", "Presentation",
  "FileText", "Clock", "CalendarDays", "MapPin", "Baby", "UserRoundCheck", "CircleCheck",
];
