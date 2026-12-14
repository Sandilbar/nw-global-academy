import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthError } from "@/lib/auth/session";
import { fromDateTimeLocal } from "@/lib/utils";

/* ------------------------------------------------------------------ links / URLs ---- */

/** Internal path (/…, not //…), in-page anchor (#…), http(s) URL, mailto: or tel:. Never javascript:/data:. */
export function isSafeHref(v: string): boolean {
  if (!v) return true;
  if (/[\s<>"'`]/.test(v)) return false;
  if (v.startsWith("/")) return !v.startsWith("//") && !v.startsWith("/\\");
  if (v.startsWith("#")) return /^#[A-Za-z0-9_-]+$/.test(v);
  if (/^mailto:[^@\s]+@[^@\s]+$/i.test(v)) return true;
  if (/^tel:\+?[0-9-]{5,20}$/i.test(v)) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Absolute http(s) URL only. */
export function isHttpUrl(v: string): boolean {
  if (!v) return true;
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && !/[\s<>"'`]/.test(v);
  } catch {
    return false;
  }
}

/** Image source: uploaded media (/media/{id}), static site image (/images/…) or an https URL. */
export function isImageUrl(v: string): boolean {
  if (!v) return true;
  if (/^\/media\/[0-9a-f-]{36}$/i.test(v)) return true;
  if (/^\/images\/[\w\-./]+$/.test(v) && !v.includes("..")) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !/[\s<>"'`]/.test(v);
  } catch {
    return false;
  }
}

const HREF_MSG = "Tautan harus diawali /, #, https://, mailto: atau tel:.";
const URL_MSG = "URL harus diawali http:// atau https://.";
const IMG_MSG = "Gambar harus dari Media Library (/media/…), /images/… atau URL https://.";

/** Optional link (internal or external). Empty → null. */
export const zOptHref = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .refine((v) => isSafeHref(v ?? ""), HREF_MSG)
    .transform((v) => (v ? v : null));

/** Optional absolute http(s) URL. Empty → null. */
export const zOptUrl = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .refine((v) => isHttpUrl(v ?? ""), URL_MSG)
    .transform((v) => (v ? v : null));

/** Optional image URL. Empty → null. */
export const zOptImage = () =>
  z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine((v) => isImageUrl(v ?? ""), IMG_MSG)
    .transform((v) => (v ? v : null));

/** Required image URL. */
export const zImage = (label = "Gambar wajib diunggah.") =>
  z.string().trim().min(1, label).max(500).refine((v) => isImageUrl(v), IMG_MSG);

/** URL-safe slug (a-z, 0-9, dashes). */
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const zSlug = () =>
  z
    .string()
    .trim()
    .toLowerCase()
    .max(80, "Maksimal 80 karakter.")
    .refine((v) => v === "" || SLUG_RE.test(v), "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-).");

/** <input type="datetime-local"> (interpreted in WITA). Empty → null. */
export const zDateTimeLocal = () =>
  z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !!fromDateTimeLocal(v), "Tanggal/waktu tidak valid.")
    .transform((v) => (v ? fromDateTimeLocal(v) : null));

export const zEnum = <T extends readonly [string, ...string[]]>(values: T, msg = "Pilihan tidak valid.") => z.enum(values, msg);

/* ------------------------------------------------------------------ misc ---- */

/** Escape LIKE wildcards in user input (used with ilike / like, default escape char is backslash). */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (m) => "\\" + m);
}

/** `%term%` pattern for ilike. */
export const likeTerm = (s: string) => `%${escapeLike(s.trim().slice(0, 100))}%`;

/** Revalidate public paths after content changes. Pass "layout" as the only arg to refresh the whole site. */
export function revalidatePublic(...paths: string[]) {
  for (const p of paths) {
    if (p === "layout") revalidatePath("/", "layout");
    else revalidatePath(p);
  }
}

/**
 * Move `id` one step up/down inside an ordered id list, then persist a dense 0..n-1 order
 * (only rows whose position changed are written). Returns false when the move is impossible.
 */
export async function moveInOrder(
  orderedIds: string[],
  current: Map<string, number>,
  id: string,
  dir: "up" | "down",
  write: (id: string, sortOrder: number) => Promise<unknown>,
): Promise<boolean> {
  const idx = orderedIds.indexOf(id);
  const target = dir === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || target < 0 || target >= orderedIds.length) return false;
  const next = [...orderedIds];
  [next[idx], next[target]] = [next[target], next[idx]];
  for (const [i, rowId] of next.entries()) {
    if (current.get(rowId) !== i) await write(rowId, i);
  }
  return true;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Bound-argument guard: server-action bound args travel through the client, so validate them.
 * Throws AuthError so runAction() turns it into a user-facing message.
 */
export function assertUuid(id: unknown): asserts id is string {
  if (typeof id !== "string" || !UUID_RE.test(id)) throw new AuthError("Data tidak valid.");
}
export function assertOneOf<T extends string>(v: unknown, values: readonly T[]): asserts v is T {
  if (typeof v !== "string" || !values.includes(v as T)) throw new AuthError("Data tidak valid.");
}

/** Date range filter from `YYYY-MM-DD` strings (interpreted in WITA). */
export function dayStart(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00+08:00`);
  return isNaN(d.getTime()) ? null : d;
}
export function dayEnd(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T23:59:59.999+08:00`);
  return isNaN(d.getTime()) ? null : d;
}
