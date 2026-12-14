import "server-only";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/actions";
import { safeUrl } from "@/lib/sanitize";

/** User-facing error. Throw inside an action (also inside db.transaction → rollback). */
export class ActionError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

/** runAction + ActionError → { ok:false, message }. */
export function act(fn: () => Promise<ActionState>): Promise<ActionState> {
  return runAction(async () => {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ActionError) return { ok: false, message: e.message, fieldErrors: e.fieldErrors };
      throw e;
    }
  });
}

const TZ = "Asia/Makassar";
/** Today's date (YYYY-MM-DD) in WITA. */
export function todayWita(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export const startOfDayWita = (date: string) => new Date(`${date}T00:00:00+08:00`);
export const endOfDayWita = (date: string) => new Date(`${date}T23:59:59+08:00`);

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string | null | undefined): v is string => !!v && UUID_RE.test(v);

/** Hidden-input JSON array (repeaters) parsed with zod. Errors map to `${field}.${i}.${key}`. */
export function zJsonArray<T extends z.ZodTypeAny>(item: T, max = 20) {
  return z.preprocess(
    (v) => {
      if (v === undefined || v === null || v === "") return [];
      if (typeof v !== "string") return v;
      try {
        return JSON.parse(v);
      } catch {
        return null;
      }
    },
    z.array(item, { error: "Format data tidak valid." }).max(max, `Maksimal ${max} item.`),
  );
}

export const zPhone = () =>
  z
    .string()
    .trim()
    .max(30, "Maksimal 30 karakter.")
    .optional()
    .refine((v) => !v || /^[0-9+()\-\s.]{6,30}$/.test(v), "Nomor telepon tidak valid.")
    .transform((v) => (v ? v : null));

/** Uploaded private/public asset URL (/api/files/<uuid> or /media/<uuid>) or empty. */
export const zAssetUrl = () =>
  z
    .string()
    .trim()
    .max(300)
    .optional()
    .refine((v) => !v || /^\/(api\/files|media)\/[0-9a-f-]{36}$/i.test(v), "File tidak valid.")
    .transform((v) => (v ? v : null));

/** Image URL for public content: site-relative path (/images/…, /media/…) or http(s) URL. */
export const zImageUrl = () =>
  z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine((v) => !v || /^\/(?!\/)[\w\-./%]+$/.test(v) || !!safeUrl(v), "URL gambar tidak valid.")
    .transform((v) => (v ? (v.startsWith("/") ? v : safeUrl(v)) : null));

export const zSlug = () =>
  z
    .string()
    .trim()
    .toLowerCase()
    .max(80, "Maksimal 80 karakter.")
    .optional()
    .refine((v) => !v || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Slug hanya huruf kecil, angka, dan tanda hubung.");

export function escapeLike(q: string) {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}
