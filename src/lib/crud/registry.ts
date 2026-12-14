import "server-only";
import { asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  announcements, articleTags, articles, auditLogs, categories, classes, contactMessages, events, faqs, galleryItems, levels, navigationItems, programs, schedules, tags, testimonials, tutors,
} from "@/db/schema";
import type { Permission } from "@/lib/auth/permissions";
import { slugify } from "@/lib/utils";
import type { ColumnDef, FieldDef, Opt } from "./fields";

export type Entity = {
  key: string;
  title: string;
  singular: string;
  description?: string;
  perm: Permission;
  table: PgTable;
  fields: FieldDef[];
  columns: ColumnDef[];
  search?: string[];
  order: () => SQL[];
  /** fixed condition + values (e.g. articles.type) */
  scope?: { where: () => SQL; values: Record<string, unknown> };
  statusFilter?: Opt[];
  readOnly?: boolean;
  noCreate?: boolean;
  noDelete?: boolean;
  loadOptions?: () => Promise<Record<string, Opt[]>>;
  beforeSave?: (v: Record<string, unknown>, id: string | null) => Promise<string | void> | string | void;
  afterSave?: (id: string, v: Record<string, unknown>, fd: FormData) => Promise<void>;
  loadExtra?: (id: string) => Promise<Record<string, string>>;
  publicPath?: (row: Record<string, unknown>) => string | null;
};

const S = (pairs: [string, string][]): Opt[] => pairs.map(([value, label]) => ({ value, label }));
const PUB3 = S([["draft", "Draft"], ["published", "Published"], ["archived", "Diarsipkan"]]);
const PUB2 = S([["draft", "Draft"], ["published", "Published"]]);
const ART_STATUS = S([["draft", "Draft"], ["published", "Published"], ["scheduled", "Terjadwal"], ["archived", "Diarsipkan"]]);
const programOpts = async () => (await db.select({ value: programs.id, label: programs.name }).from(programs).orderBy(asc(programs.sortOrder))) as Opt[];
const classOpts = async () => (await db.select({ value: classes.id, label: classes.name }).from(classes).where(sql`${classes.status} <> 'cancelled'`).orderBy(asc(classes.name))) as Opt[];

function articleEntity(type: "resource" | "news"): Entity {
  const isNews = type === "news";
  return {
    key: isNews ? "news" : "articles",
    title: isNews ? "News & Activities" : "Learning Resources",
    singular: isNews ? "berita" : "artikel",
    perm: "articles.manage",
    table: articles,
    scope: { where: () => eq(articles.type, type), values: { type } },
    fields: [
      { name: "title", label: "Judul", type: "text", required: true, max: 200, full: true },
      { name: "slug", label: "Slug URL", type: "slug", hint: "Kosongkan untuk dibuat otomatis dari judul." },
      { name: "categoryId", label: "Kategori", type: "select", optionsKey: "categories" },
      { name: "excerpt", label: "Ringkasan", type: "textarea", max: 400, full: true },
      { name: "content", label: "Konten", type: "richtext", full: true },
      { name: "thumbnailUrl", label: "Thumbnail", type: "image" },
      { name: "authorName", label: "Penulis", type: "text", max: 100 },
      { name: "status", label: "Status", type: "select", options: ART_STATUS, required: true },
      { name: "publishedAt", label: "Tanggal publikasi", type: "datetime", hint: "Untuk status Terjadwal: waktu tayang otomatis." },
      { name: "featured", label: "Tampilkan sebagai unggulan", type: "bool" },
      { name: "tags", label: "Tag", type: "lines", virtual: true, hint: "Satu tag per baris." },
      { name: "seoTitle", label: "SEO title", type: "text", max: 70 },
      { name: "seoDescription", label: "SEO description", type: "textarea", max: 170 },
    ],
    columns: [{ key: "title", label: "Judul" }, { key: "categoryId", label: "Kategori", kind: "option" }, { key: "status", label: "Status", kind: "status" }, { key: "publishedAt", label: "Publikasi", kind: "date" }, { key: "updatedAt", label: "Diubah", kind: "datetime" }],
    search: ["title", "excerpt"],
    statusFilter: ART_STATUS,
    order: () => [desc(articles.updatedAt)],
    loadOptions: async () => ({ categories: (await db.select({ value: categories.id, label: categories.name }).from(categories).where(eq(categories.type, type)).orderBy(asc(categories.sortOrder))) as Opt[] }),
    beforeSave: (v) => {
      if (v.status === "published" && !v.publishedAt) v.publishedAt = new Date();
      if (v.status === "scheduled" && !v.publishedAt) return "Isi tanggal publikasi untuk artikel terjadwal.";
    },
    afterSave: async (id, v) => {
      const names = [...new Set((v.tags as string[]).map((t) => t.slice(0, 40)))].slice(0, 15);
      await db.delete(articleTags).where(eq(articleTags.articleId, id));
      if (!names.length) return;
      const rows = names.map((name) => ({ name, slug: slugify(name) })).filter((t) => t.slug);
      await db.insert(tags).values(rows).onConflictDoNothing();
      const ids = await db.select({ id: tags.id }).from(tags).where(inArray(tags.slug, rows.map((r) => r.slug)));
      if (ids.length) await db.insert(articleTags).values(ids.map((t) => ({ articleId: id, tagId: t.id }))).onConflictDoNothing();
    },
    loadExtra: async (id) => {
      const t = await db.select({ name: tags.name }).from(articleTags).innerJoin(tags, eq(tags.id, articleTags.tagId)).where(eq(articleTags.articleId, id));
      return { tags: t.map((x) => x.name).join("\n") };
    },
    publicPath: (r) => (r.status === "published" ? `/${isNews ? "news" : "resources"}/${r.slug}` : null),
  };
}

export const ENTITIES: Entity[] = [
  {
    key: "programs", title: "Program", singular: "program", perm: "academics.manage", table: programs,
    description: "Program yang tampil di website dan dipakai untuk pendaftaran siswa.",
    fields: [
      { name: "name", label: "Nama program", type: "text", required: true, max: 120 },
      { name: "slug", label: "Slug URL", type: "slug", from: "name" },
      { name: "tagline", label: "Tagline", type: "text", max: 160 },
      { name: "category", label: "Kategori", type: "text", max: 60, hint: "Mis. Kids, Teens, Test Prep" },
      { name: "shortDescription", label: "Deskripsi singkat", type: "textarea", max: 400, full: true },
      { name: "description", label: "Deskripsi lengkap", type: "richtext", full: true },
      { name: "imageUrl", label: "Gambar", type: "image" },
      { name: "targetAudience", label: "Target peserta", type: "text" },
      { name: "duration", label: "Durasi", type: "text" },
      { name: "meetings", label: "Jumlah pertemuan", type: "text" },
      { name: "priceLabel", label: "Biaya (teks)", type: "text", hint: "Jangan cantumkan harga lama yang belum dikonfirmasi." },
      { name: "levelInfo", label: "Info level", type: "text" },
      { name: "learningOutcomes", label: "Learning outcomes", type: "lines", hint: "Satu per baris." },
      { name: "facilities", label: "Fasilitas", type: "lines", hint: "Satu per baris." },
      { name: "curriculum", label: "Kurikulum", type: "richtext", full: true },
      { name: "learningMethods", label: "Metode pembelajaran", type: "richtext", full: true },
      { name: "assessmentInfo", label: "Assessment", type: "richtext", full: true },
      { name: "registrationInfo", label: "Info pendaftaran", type: "textarea", max: 1000 },
      { name: "faq", label: "FAQ program", type: "rows", cols: ["q", "a"], hint: "Format: Pertanyaan | Jawaban (satu per baris)", full: true },
      { name: "status", label: "Status", type: "select", options: PUB3, required: true },
      { name: "featured", label: "Unggulan", type: "bool" },
      { name: "sortOrder", label: "Urutan", type: "number" },
      { name: "seoTitle", label: "SEO title", type: "text", max: 70 },
      { name: "seoDescription", label: "SEO description", type: "textarea", max: 170 },
    ],
    columns: [{ key: "name", label: "Program" }, { key: "category", label: "Kategori" }, { key: "status", label: "Status", kind: "status" }, { key: "sortOrder", label: "Urutan" }],
    search: ["name"], statusFilter: PUB3, order: () => [asc(programs.sortOrder), asc(programs.name)],
    publicPath: (r) => (r.status === "published" ? `/programs/${r.slug}` : null),
  },
  {
    key: "levels", title: "Level", singular: "level", perm: "academics.manage", table: levels,
    fields: [
      { name: "programId", label: "Program", type: "select", optionsKey: "programs", required: true },
      { name: "name", label: "Nama level", type: "text", required: true, max: 80 },
      { name: "code", label: "Kode", type: "text", max: 20 },
      { name: "description", label: "Deskripsi", type: "textarea", max: 1000, full: true },
      { name: "sortOrder", label: "Urutan", type: "number" },
    ],
    columns: [{ key: "name", label: "Level" }, { key: "programId", label: "Program", kind: "option" }, { key: "code", label: "Kode" }, { key: "sortOrder", label: "Urutan" }],
    search: ["name"], order: () => [asc(levels.programId), asc(levels.sortOrder)],
    loadOptions: async () => ({ programs: await programOpts() }),
  },
  {
    key: "tutors", title: "Tutor", singular: "tutor", perm: "academics.manage", table: tutors,
    fields: [
      { name: "honorific", label: "Sapaan", type: "text", max: 20, hint: "Mis. Ms., Mr." },
      { name: "name", label: "Nama", type: "text", required: true, max: 120 },
      { name: "slug", label: "Slug", type: "slug", from: "name" },
      { name: "headline", label: "Headline", type: "text", max: 160 },
      { name: "email", label: "Email", type: "email" },
      { name: "photoUrl", label: "Foto", type: "image" },
      { name: "bio", label: "Bio", type: "textarea", max: 3000, full: true },
      { name: "education", label: "Pendidikan", type: "rows", cols: ["degree", "institution", "country", "year"], hint: "Gelar | Institusi | Negara | Tahun", full: true },
      { name: "certifications", label: "Sertifikasi", type: "rows", cols: ["name", "score", "year", "verified:bool"], hint: "Nama | Skor | Tahun | ya (jika sudah diverifikasi — hanya yang terverifikasi tampil di website)", full: true },
      { name: "expertise", label: "Keahlian", type: "lines" },
      { name: "achievements", label: "Prestasi", type: "lines" },
      { name: "experience", label: "Pengalaman", type: "textarea", max: 3000 },
      { name: "socialLinks", label: "Media sosial", type: "rows", cols: ["platform", "url", "label"], hint: "Platform | URL https | Label", full: true },
      { name: "status", label: "Status", type: "select", options: S([["active", "Aktif"], ["inactive", "Nonaktif"]]), required: true },
      { name: "showOnWebsite", label: "Tampilkan di website", type: "bool" },
      { name: "sortOrder", label: "Urutan", type: "number" },
    ],
    columns: [{ key: "photoUrl", label: "", kind: "image" }, { key: "name", label: "Nama" }, { key: "headline", label: "Headline" }, { key: "status", label: "Status", kind: "status" }, { key: "showOnWebsite", label: "Di website", kind: "bool" }],
    search: ["name"], order: () => [asc(tutors.sortOrder), asc(tutors.name)],
    beforeSave: (v) => {
      for (const s of (v.socialLinks as { url?: string }[]) ?? []) if (s.url && !/^https:\/\//.test(s.url)) return "URL media sosial harus diawali https://";
    },
  },
  {
    key: "schedules", title: "Jadwal", singular: "jadwal", perm: "academics.manage", table: schedules,
    fields: [
      { name: "classId", label: "Kelas", type: "select", optionsKey: "classes", required: true },
      { name: "title", label: "Judul sesi", type: "text", required: true, max: 160 },
      { name: "startsAt", label: "Mulai", type: "datetime", required: true },
      { name: "endsAt", label: "Selesai", type: "datetime" },
      { name: "location", label: "Lokasi / link", type: "text", max: 300 },
      { name: "status", label: "Status", type: "select", options: S([["scheduled", "Terjadwal"], ["rescheduled", "Dijadwal ulang"], ["cancelled", "Dibatalkan"], ["done", "Selesai"]]), required: true },
      { name: "note", label: "Catatan", type: "textarea", max: 1000, full: true },
    ],
    columns: [{ key: "startsAt", label: "Waktu", kind: "datetime" }, { key: "title", label: "Sesi" }, { key: "classId", label: "Kelas", kind: "option" }, { key: "status", label: "Status", kind: "status" }],
    search: ["title"], order: () => [desc(schedules.startsAt)],
    loadOptions: async () => ({ classes: await classOpts() }),
    beforeSave: (v) => { if (v.endsAt && v.startsAt && (v.endsAt as Date) < (v.startsAt as Date)) return "Waktu selesai harus setelah waktu mulai."; },
  },
  articleEntity("resource"),
  articleEntity("news"),
  {
    key: "categories", title: "Kategori", singular: "kategori", perm: "articles.manage", table: categories,
    fields: [
      { name: "type", label: "Jenis", type: "select", options: S([["resource", "Learning Resources"], ["news", "News"]]), required: true },
      { name: "name", label: "Nama", type: "text", required: true, max: 80 },
      { name: "slug", label: "Slug", type: "slug", from: "name" },
      { name: "description", label: "Deskripsi", type: "textarea", max: 500 },
      { name: "sortOrder", label: "Urutan", type: "number" },
    ],
    columns: [{ key: "name", label: "Nama" }, { key: "type", label: "Jenis" }, { key: "slug", label: "Slug" }, { key: "sortOrder", label: "Urutan" }],
    search: ["name"], order: () => [asc(categories.type), asc(categories.sortOrder)],
  },
  {
    key: "announcements", title: "Pengumuman", singular: "pengumuman", perm: "announcements.manage", table: announcements,
    description: "Bar pengumuman website, atau pengumuman untuk semua siswa / program / kelas tertentu.",
    fields: [
      { name: "title", label: "Judul", type: "text", required: true, max: 200, full: true },
      { name: "scope", label: "Ditujukan ke", type: "select", options: S([["site_bar", "Bar pengumuman website (publik)"], ["all_students", "Semua siswa"], ["program", "Siswa program tertentu"], ["class", "Siswa kelas tertentu"]]), required: true },
      { name: "programId", label: "Program (jika per program)", type: "select", optionsKey: "programs" },
      { name: "classId", label: "Kelas (jika per kelas)", type: "select", optionsKey: "classes" },
      { name: "body", label: "Isi", type: "richtext", full: true },
      { name: "linkLabel", label: "Label tautan", type: "text", max: 60 },
      { name: "linkUrl", label: "URL tautan", type: "url" },
      { name: "kind", label: "Jenis", type: "select", options: S([["info", "Info"], ["important", "Penting"], ["event", "Event"]]), required: true },
      { name: "status", label: "Status", type: "select", options: PUB3, required: true },
      { name: "startsAt", label: "Tampil mulai", type: "datetime" },
      { name: "endsAt", label: "Tampil sampai", type: "datetime" },
      { name: "pinned", label: "Sematkan di atas", type: "bool" },
    ],
    columns: [{ key: "title", label: "Judul" }, { key: "scope", label: "Target" }, { key: "status", label: "Status", kind: "status" }, { key: "startsAt", label: "Mulai", kind: "datetime" }],
    search: ["title"], statusFilter: PUB3, order: () => [desc(announcements.createdAt)],
    loadOptions: async () => ({ programs: await programOpts(), classes: await classOpts() }),
    beforeSave: (v) => {
      if (v.scope === "program" && !v.programId) return "Pilih program.";
      if (v.scope === "class" && !v.classId) return "Pilih kelas.";
      if (v.scope !== "program") v.programId = null;
      if (v.scope !== "class") v.classId = null;
    },
  },
  {
    key: "faqs", title: "FAQ", singular: "FAQ", perm: "website.manage", table: faqs,
    fields: [
      { name: "question", label: "Pertanyaan", type: "text", required: true, max: 300, full: true },
      { name: "answer", label: "Jawaban", type: "textarea", required: true, max: 3000, full: true },
      { name: "category", label: "Kategori", type: "select", options: S([["umum", "Umum"], ["program", "Program"], ["pendaftaran", "Pendaftaran"], ["pembelajaran", "Pembelajaran"], ["portal", "Student Portal"]]), required: true },
      { name: "status", label: "Status", type: "select", options: PUB2, required: true },
      { name: "sortOrder", label: "Urutan", type: "number" },
    ],
    columns: [{ key: "question", label: "Pertanyaan" }, { key: "category", label: "Kategori" }, { key: "status", label: "Status", kind: "status" }, { key: "sortOrder", label: "Urutan" }],
    search: ["question"], statusFilter: PUB2, order: () => [asc(faqs.sortOrder)],
  },
  {
    key: "testimonials", title: "Testimonial", singular: "testimonial", perm: "website.manage", table: testimonials,
    description: "Hanya testimonial asli dengan izin tertulis yang boleh dipublikasikan.",
    fields: [
      { name: "name", label: "Nama", type: "text", required: true, max: 100 },
      { name: "role", label: "Keterangan", type: "text", max: 100, hint: "Mis. Siswa Junior, Orang tua siswa" },
      { name: "quote", label: "Testimonial", type: "textarea", required: true, max: 1500, full: true },
      { name: "photoUrl", label: "Foto", type: "image" },
      { name: "rating", label: "Rating (1-5)", type: "number" },
      { name: "programId", label: "Program", type: "select", optionsKey: "programs" },
      { name: "consentConfirmed", label: "Saya sudah memiliki izin dari pemberi testimonial", type: "bool", full: true },
      { name: "status", label: "Status", type: "select", options: PUB2, required: true },
      { name: "sortOrder", label: "Urutan", type: "number" },
    ],
    columns: [{ key: "name", label: "Nama" }, { key: "role", label: "Keterangan" }, { key: "consentConfirmed", label: "Izin", kind: "bool" }, { key: "status", label: "Status", kind: "status" }],
    search: ["name"], order: () => [asc(testimonials.sortOrder)],
    loadOptions: async () => ({ programs: await programOpts() }),
    beforeSave: (v) => {
      if (v.status === "published" && !v.consentConfirmed) return "Testimonial hanya boleh dipublikasikan jika izin sudah dikonfirmasi.";
      if (v.rating != null && ((v.rating as number) < 1 || (v.rating as number) > 5)) return "Rating harus 1–5.";
    },
  },
  {
    key: "events", title: "Event", singular: "event", perm: "website.manage", table: events,
    fields: [
      { name: "title", label: "Judul", type: "text", required: true, max: 200, full: true },
      { name: "slug", label: "Slug", type: "slug" },
      { name: "startsAt", label: "Mulai", type: "datetime", required: true },
      { name: "endsAt", label: "Selesai", type: "datetime" },
      { name: "location", label: "Lokasi", type: "text" },
      { name: "registrationUrl", label: "URL pendaftaran", type: "url" },
      { name: "imageUrl", label: "Gambar", type: "image" },
      { name: "description", label: "Deskripsi", type: "textarea", max: 3000, full: true },
      { name: "status", label: "Status", type: "select", options: PUB3, required: true },
    ],
    columns: [{ key: "title", label: "Event" }, { key: "startsAt", label: "Mulai", kind: "datetime" }, { key: "status", label: "Status", kind: "status" }],
    search: ["title"], statusFilter: PUB3, order: () => [desc(events.startsAt)],
  },
  {
    key: "gallery", title: "Galeri", singular: "foto", perm: "website.manage", table: galleryItems,
    fields: [
      { name: "title", label: "Judul", type: "text", required: true, max: 160 },
      { name: "imageUrl", label: "Gambar", type: "image", required: true },
      { name: "caption", label: "Caption", type: "textarea", max: 500, full: true },
      { name: "album", label: "Album", type: "text", max: 80 },
      { name: "takenAt", label: "Tanggal", type: "date" },
      { name: "status", label: "Status", type: "select", options: PUB2, required: true },
      { name: "sortOrder", label: "Urutan", type: "number" },
    ],
    columns: [{ key: "imageUrl", label: "", kind: "image" }, { key: "title", label: "Judul" }, { key: "album", label: "Album" }, { key: "status", label: "Status", kind: "status" }],
    search: ["title"], order: () => [asc(galleryItems.sortOrder), desc(galleryItems.createdAt)],
  },
  {
    key: "inquiries", title: "Pesan Masuk", singular: "pesan", perm: "inquiries.view", table: contactMessages, noCreate: true,
    description: "Pesan dari formulir kontak website.",
    fields: [
      { name: "name", label: "Nama", type: "text", required: true },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Telepon", type: "text" },
      { name: "programInterest", label: "Program diminati", type: "text" },
      { name: "message", label: "Pesan", type: "textarea", required: true, full: true },
      { name: "status", label: "Status", type: "select", options: S([["new", "Baru"], ["in_progress", "Diproses"], ["closed", "Selesai"]]), required: true },
    ],
    columns: [{ key: "createdAt", label: "Masuk", kind: "datetime" }, { key: "name", label: "Nama" }, { key: "programInterest", label: "Program" }, { key: "status", label: "Status", kind: "status" }],
    search: ["name", "message"], statusFilter: S([["new", "Baru"], ["in_progress", "Diproses"], ["closed", "Selesai"]]), order: () => [desc(contactMessages.createdAt)],
  },
  {
    key: "navigation", title: "Navigasi", singular: "menu", perm: "website.manage", table: navigationItems,
    fields: [
      { name: "location", label: "Lokasi", type: "select", options: S([["header", "Header"], ["footer_explore", "Footer · Jelajahi"], ["footer_legal", "Footer · Legal"]]), required: true },
      { name: "label", label: "Label", type: "text", required: true, max: 40 },
      { name: "href", label: "Tautan", type: "url", required: true },
      { name: "sortOrder", label: "Urutan", type: "number" },
      { name: "enabled", label: "Aktif", type: "bool" },
      { name: "openInNewTab", label: "Buka di tab baru", type: "bool" },
    ],
    columns: [{ key: "label", label: "Label" }, { key: "location", label: "Lokasi" }, { key: "href", label: "Tautan" }, { key: "enabled", label: "Aktif", kind: "bool" }],
    order: () => [asc(navigationItems.location), asc(navigationItems.sortOrder)],
  },
  {
    key: "audit-logs", title: "Audit Log", singular: "log", perm: "audit.view", table: auditLogs, readOnly: true,
    fields: [
      { name: "actorName", label: "Pelaku", type: "text" },
      { name: "action", label: "Aksi", type: "text" },
      { name: "entityType", label: "Entitas", type: "text" },
      { name: "entityId", label: "ID entitas", type: "text" },
      { name: "summary", label: "Ringkasan", type: "textarea", full: true },
      { name: "ip", label: "IP", type: "text" },
    ],
    columns: [{ key: "createdAt", label: "Waktu", kind: "datetime" }, { key: "actorName", label: "Pelaku" }, { key: "action", label: "Aksi" }, { key: "entityType", label: "Entitas" }, { key: "summary", label: "Ringkasan" }],
    search: ["action", "actorName", "summary"], order: () => [desc(auditLogs.createdAt)],
  },
];

export const getEntity = (key: string) => ENTITIES.find((e) => e.key === key) ?? null;
