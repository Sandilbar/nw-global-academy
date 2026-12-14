import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { storage } from "@/lib/storage";

export type MediaCategory = "image" | "pdf" | "document" | "presentation" | "video" | "audio" | "worksheet" | "other";

type Rule = { mime: string; category: MediaCategory; magic?: (b: Buffer) => boolean };
const startsWith = (sig: number[], off = 0) => (b: Buffer) => sig.every((v, i) => b[off + i] === v);
const ZIP = startsWith([0x50, 0x4b, 0x03, 0x04]);
const OLE = startsWith([0xd0, 0xcf, 0x11, 0xe0]);
const FTYP = (b: Buffer) => b.subarray(4, 8).toString("latin1") === "ftyp";

/** Allowed file types (extension → expected MIME, category, magic-byte check). SVG/HTML/JS are never accepted. */
export const FILE_RULES: Record<string, Rule> = {
  jpg: { mime: "image/jpeg", category: "image", magic: startsWith([0xff, 0xd8, 0xff]) },
  jpeg: { mime: "image/jpeg", category: "image", magic: startsWith([0xff, 0xd8, 0xff]) },
  png: { mime: "image/png", category: "image", magic: startsWith([0x89, 0x50, 0x4e, 0x47]) },
  gif: { mime: "image/gif", category: "image", magic: startsWith([0x47, 0x49, 0x46]) },
  webp: { mime: "image/webp", category: "image", magic: (b) => b.subarray(8, 12).toString("latin1") === "WEBP" },
  pdf: { mime: "application/pdf", category: "pdf", magic: startsWith([0x25, 0x50, 0x44, 0x46]) },
  doc: { mime: "application/msword", category: "document", magic: OLE },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", category: "document", magic: ZIP },
  xls: { mime: "application/vnd.ms-excel", category: "document", magic: OLE },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", category: "document", magic: ZIP },
  ppt: { mime: "application/vnd.ms-powerpoint", category: "presentation", magic: OLE },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", category: "presentation", magic: ZIP },
  txt: { mime: "text/plain; charset=utf-8", category: "document" },
  mp3: { mime: "audio/mpeg", category: "audio", magic: (b) => startsWith([0x49, 0x44, 0x33])(b) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  m4a: { mime: "audio/mp4", category: "audio", magic: FTYP },
  wav: { mime: "audio/wav", category: "audio", magic: startsWith([0x52, 0x49, 0x46, 0x46]) },
  ogg: { mime: "audio/ogg", category: "audio", magic: startsWith([0x4f, 0x67, 0x67, 0x53]) },
  mp4: { mime: "video/mp4", category: "video", magic: FTYP },
  webm: { mime: "video/webm", category: "video", magic: startsWith([0x1a, 0x45, 0xdf, 0xa3]) },
};

const MB = 1024 * 1024;
/** Max upload size per category (MB), overridable with UPLOAD_MAX_MB_<CATEGORY>. Netlify functions cap request bodies at ~6 MB. */
export function maxBytesFor(category: MediaCategory): number {
  const env = process.env[`UPLOAD_MAX_MB_${category.toUpperCase()}`];
  const defaults: Record<MediaCategory, number> = { image: 8, pdf: 25, document: 20, presentation: 30, worksheet: 20, audio: 30, video: 200, other: 10 };
  return (env ? Number(env) : defaults[category]) * MB;
}

export class UploadError extends Error {}

export function extOf(name: string) {
  return (name.split(".").pop() || "").toLowerCase();
}

/**
 * Validate & store an uploaded file, create its media_assets row.
 * `allowedExts` narrows the accepted types (e.g. student submissions).
 */
export async function saveUpload(
  file: File,
  opts: {
    uploadedById: string;
    visibility: "public" | "private";
    purpose: "library" | "submission" | "avatar";
    allowedExts?: string[];
    categoryOverride?: MediaCategory; // e.g. 'worksheet'
    displayName?: string;
    maxBytes?: number;
  },
) {
  if (!file || typeof file === "string" || file.size === 0) throw new UploadError("File tidak ditemukan.");
  const ext = extOf(file.name);
  const rule = FILE_RULES[ext];
  if (!rule || (opts.allowedExts && !opts.allowedExts.includes(ext))) {
    throw new UploadError(`Tipe file .${ext || "?"} tidak diizinkan.`);
  }
  const category = opts.categoryOverride ?? rule.category;
  const limit = opts.maxBytes ?? maxBytesFor(rule.category);
  if (file.size > limit) throw new UploadError(`Ukuran file melebihi batas ${Math.round(limit / MB)} MB.`);
  const buf = Buffer.from(await file.arrayBuffer());
  if (rule.magic && !rule.magic(buf)) throw new UploadError("Isi file tidak sesuai dengan ekstensinya.");

  const id = randomUUID();
  const d = new Date();
  const key = `${opts.purpose}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${id}.${ext}`;
  await storage().put(key, buf, rule.mime);
  const safeName = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 150);
  const [asset] = await db
    .insert(mediaAssets)
    .values({
      id,
      storageKey: key,
      originalName: safeName,
      displayName: (opts.displayName || safeName).slice(0, 150),
      mimeType: rule.mime,
      sizeBytes: buf.length,
      category,
      visibility: opts.visibility,
      purpose: opts.purpose,
      uploadedById: opts.uploadedById,
    })
    .returning();
  return { ...asset, url: assetUrl(asset) };
}

export function assetUrl(a: { id: string; visibility: string }) {
  return a.visibility === "public" ? `/media/${a.id}` : `/api/files/${a.id}`;
}
