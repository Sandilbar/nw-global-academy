import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { slugify } from "@/lib/utils";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

/** `%term%` for ILIKE with LIKE wildcards escaped (user input is still parameterised by Drizzle). */
export function likeTerm(q: string): string {
  return `%${q.trim().slice(0, 100).replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

/** Unique course slug: base, base-2, base-3 … (excluding the course being edited). */
export async function uniqueCourseSlug(input: string, excludeId?: string | null): Promise<string> {
  const base = slugify(input) || "course";
  for (let i = 1; i < 200; i++) {
    const candidate = i === 1 ? base : `${base.slice(0, 74)}-${i}`;
    const [hit] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(excludeId ? and(eq(courses.slug, candidate), ne(courses.id, excludeId)) : eq(courses.slug, candidate))
      .limit(1);
    if (!hit) return candidate;
  }
  return `${base.slice(0, 60)}-${Date.now().toString(36)}`;
}

/** Validate a cover/image URL coming from FileUpload (public media) or an external http(s) URL. */
export function cleanImageUrl(v: string | null | undefined): string | null | false {
  if (!v) return null;
  if (/^\/media\/[0-9a-f-]{36}$/i.test(v)) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : false;
  } catch {
    return false;
  }
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** audit action for a status change of publishable content ("content.publish" / "content.unpublish" / fallback) */
export function publishAuditAction(oldStatus: string | null, newStatus: string, fallback: string): string {
  const live = (s: string | null) => s === "published" || s === "scheduled";
  if (live(newStatus) && !live(oldStatus)) return "content.publish";
  if (!live(newStatus) && live(oldStatus)) return "content.unpublish";
  return fallback;
}

/** ActionState with a single field error */
export function fieldError(field: string, message: string) {
  return { ok: false as const, message, fieldErrors: { [field]: message } };
}

export const notFoundState = (what = "Data") => ({ ok: false as const, message: `${what} tidak ditemukan atau Anda tidak memiliki akses.` });
