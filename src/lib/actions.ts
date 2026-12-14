import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/auth/session";

import type { ActionState } from "@/lib/action-state";
export type { ActionState } from "@/lib/action-state";
export { initialActionState } from "@/lib/action-state";

export function fieldErrorsFrom(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = issue.path.join(".") || "_";
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

/** FormData → plain object (repeated keys become arrays when key ends with []). Empty strings kept as "". */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (k.endsWith("[]")) {
      const key = k.slice(0, -2);
      (out[key] = (out[key] as unknown[]) || []).push(v);
    } else out[k] = v;
  }
  return out;
}

/** Parse FormData with a zod schema. Returns data or an ActionState with field errors. */
export function parseForm<T extends z.ZodTypeAny>(schema: T, fd: FormData): { data: z.infer<T>; error?: undefined } | { data?: undefined; error: ActionState } {
  const r = schema.safeParse(formToObject(fd));
  if (!r.success) return { error: { ok: false, message: "Periksa kembali isian formulir.", fieldErrors: fieldErrorsFrom(r.error) } };
  return { data: r.data };
}

/** Wrap an action body: converts AuthError / unique violations / unknown errors into ActionState. */
export async function runAction(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (e: unknown) {
    if (isRedirectError(e)) throw e;
    if (e instanceof AuthError) return { ok: false, message: e.message };
    const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
    if (code === "23505") return { ok: false, message: "Data dengan nilai unik yang sama sudah ada (mis. slug/email/kode)." };
    if (code === "23503") return { ok: false, message: "Data masih digunakan oleh data lain sehingga tidak dapat dihapus/diubah." };
    console.error(e);
    return { ok: false, message: "Terjadi kesalahan pada server. Silakan coba lagi." };
  }
}

function isRedirectError(e: unknown) {
  const d = (e as { digest?: string })?.digest;
  return typeof d === "string" && (d.startsWith("NEXT_REDIRECT") || d.startsWith("NEXT_NOT_FOUND") || d.startsWith("NEXT_HTTP_ERROR"));
}

/* ---- zod helpers for FormData (strings in, typed values out) ---- */
export const zText = (max = 500) => z.string().trim().max(max, `Maksimal ${max} karakter.`);
export const zRequired = (max = 200, label = "Wajib diisi.") => z.string().trim().min(1, label).max(max, `Maksimal ${max} karakter.`);
export const zOptional = (max = 500) =>
  z.string().trim().max(max, `Maksimal ${max} karakter.`).optional().transform((v) => (v ? v : null));
export const zBool = () => z.union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("false"), z.literal("0"), z.literal("")]).optional().transform((v) => v === "on" || v === "true" || v === "1");
export const zInt = (min = 0, max = 1_000_000) => z.coerce.number().int("Harus bilangan bulat.").min(min).max(max);
export const zOptInt = (min = 0, max = 1_000_000) =>
  z.union([z.literal(""), z.coerce.number().int().min(min).max(max)]).optional().transform((v) => (v === "" || v === undefined ? null : v));
export const zUuid = () => z.string().uuid("Pilihan tidak valid.");
export const zOptUuid = () => z.union([z.literal(""), z.string().uuid()]).optional().transform((v) => (v ? v : null));
export const zEmail = () => z.union([z.literal(""), z.string().trim().toLowerCase().email("Email tidak valid.").max(200)]).optional().transform((v) => (v ? v : null));
export const zDate = () => z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.")]).optional().transform((v) => (v ? v : null));
/** newline-separated textarea → string[] */
export const zLines = () => z.string().optional().transform((v) => (v || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
