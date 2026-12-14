/** Shared (client + server) labels & enums for the learning admin area. No server-only imports here. */

export const COURSE_STATUSES = ["draft", "published", "archived"] as const;
export const MODULE_STATUSES = ["draft", "published", "archived"] as const;
export const LESSON_STATUSES = ["draft", "published", "scheduled", "archived"] as const;
export const WORK_STATUSES = ["draft", "published", "closed"] as const; // assignments & assessments
export const REVIEW_STATUSES = ["reviewed", "revision_required", "completed"] as const;
export const SUBMISSION_STATUSES = ["submitted", "reviewed", "revision_required", "completed"] as const;
export const ATTEMPT_STATUSES = ["in_progress", "submitted", "graded"] as const;

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  scheduled: "Terjadwal",
  archived: "Diarsipkan",
  closed: "Ditutup",
  submitted: "Dikumpulkan",
  reviewed: "Sudah dinilai",
  revision_required: "Perlu revisi",
  completed: "Selesai",
  in_progress: "Sedang dikerjakan",
  graded: "Dinilai",
};

export const statusOptions = (list: readonly string[]) => list.map((s) => ({ value: s, label: STATUS_LABEL[s] ?? s }));

export const RESOURCE_TYPES = ["pdf", "document", "presentation", "image", "video", "audio", "worksheet", "link", "embed"] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];
/** resource types that are backed by an uploaded media asset (video may also be a URL) */
export const FILE_RESOURCE_TYPES = ["pdf", "document", "presentation", "image", "video", "audio", "worksheet"] as const;

export const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  pdf: "PDF",
  document: "Dokumen",
  presentation: "Presentasi",
  image: "Gambar",
  video: "Video",
  audio: "Audio",
  worksheet: "Worksheet",
  link: "Tautan",
  embed: "Embed",
};

/** `accept` attribute for the file input per resource type */
export const RESOURCE_ACCEPT: Record<string, string> = {
  pdf: ".pdf",
  document: ".doc,.docx,.xls,.xlsx,.txt,.pdf",
  presentation: ".ppt,.pptx,.pdf",
  image: ".jpg,.jpeg,.png,.webp,.gif",
  video: ".mp4,.webm",
  audio: ".mp3,.m4a,.wav,.ogg",
  worksheet: ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp",
};

/** media_assets.category values accepted per resource type (enforced server-side) */
export const RESOURCE_ASSET_CATEGORIES: Record<string, string[]> = {
  pdf: ["pdf"],
  document: ["document", "pdf", "worksheet", "other"],
  presentation: ["presentation", "pdf"],
  image: ["image"],
  video: ["video"],
  audio: ["audio"],
  worksheet: ["worksheet", "pdf", "document", "image"],
};

export const MEDIA_CATEGORY_LABEL: Record<string, string> = {
  image: "Gambar",
  pdf: "PDF",
  document: "Dokumen",
  presentation: "Presentasi",
  video: "Video",
  audio: "Audio",
  worksheet: "Worksheet",
  other: "Lainnya",
};

export const SUBMISSION_TYPES = ["file", "image", "text", "link"] as const;
export const SUBMISSION_TYPE_LABEL: Record<string, string> = {
  file: "File (PDF/dokumen)",
  image: "Gambar/foto",
  text: "Teks jawaban",
  link: "Tautan (URL)",
};

export const QUESTION_TYPES = ["multiple_choice", "true_false", "fill_blank", "short_answer"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  multiple_choice: "Pilihan ganda",
  true_false: "Benar / Salah",
  fill_blank: "Isian singkat",
  short_answer: "Esai singkat (dinilai manual)",
};

export const GRADE_SOURCE_LABEL: Record<string, string> = {
  assignment: "Tugas",
  assessment: "Kuis",
  manual: "Manual",
};

/** 85 → "85", 85.5 → "85,5" */
export function fmtScore(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}
