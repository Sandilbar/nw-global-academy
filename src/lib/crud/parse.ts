import "server-only";
import { sanitizeRichText, safeUrl } from "@/lib/sanitize";
import { fromDateTimeLocal, slugify, toDateTimeLocal } from "@/lib/utils";
import type { FieldDef, Opt } from "./fields";

const isImageRef = (v: string) => /^\/(media|images|api\/files)\//.test(v) || /^https:\/\//.test(v);

/** Parse + validate FormData against field defs. Returns values or field errors. */
export function parseFields(fields: FieldDef[], fd: FormData, opts: Record<string, Opt[]>) {
  const values: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const raw = fd.get(f.name);
    const s = typeof raw === "string" ? raw.trim() : "";
    const req = () => f.required && (errors[f.name] = `${f.label} wajib diisi.`);
    switch (f.type) {
      case "bool":
        values[f.name] = raw === "on" || raw === "1" || raw === "true";
        break;
      case "number": {
        if (!s) { req(); values[f.name] = null; break; }
        const n = Number(s);
        if (!Number.isFinite(n)) errors[f.name] = "Harus berupa angka.";
        else values[f.name] = Math.round(n);
        break;
      }
      case "richtext": {
        const html = sanitizeRichText(typeof raw === "string" ? raw : "");
        const empty = !html.replace(/<[^>]*>/g, "").trim() && !/<(img|iframe)/.test(html);
        if (empty) { req(); values[f.name] = null; } else values[f.name] = html;
        break;
      }
      case "select": {
        if (!s) { req(); values[f.name] = null; break; }
        const list = f.options ?? (f.optionsKey ? opts[f.optionsKey] : undefined) ?? [];
        if (!list.some((o) => o.value === s)) errors[f.name] = "Pilihan tidak valid.";
        else values[f.name] = s;
        break;
      }
      case "datetime": {
        if (!s) { req(); values[f.name] = null; break; }
        const d = fromDateTimeLocal(s);
        if (!d || isNaN(d.getTime())) errors[f.name] = "Tanggal tidak valid.";
        else values[f.name] = d;
        break;
      }
      case "date":
        if (!s) { req(); values[f.name] = null; }
        else if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) errors[f.name] = "Tanggal tidak valid.";
        else values[f.name] = s;
        break;
      case "image":
        if (!s) { req(); values[f.name] = null; }
        else if (!isImageRef(s)) errors[f.name] = "Gambar harus dari Media Library atau URL https.";
        else values[f.name] = s;
        break;
      case "url":
        if (!s) { req(); values[f.name] = null; }
        else if (s.startsWith("/") && !s.startsWith("//")) values[f.name] = s;
        else if (!safeUrl(s)) errors[f.name] = "URL tidak valid (gunakan https:// atau /path).";
        else values[f.name] = safeUrl(s);
        break;
      case "email":
        if (!s) { req(); values[f.name] = null; }
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) errors[f.name] = "Email tidak valid.";
        else values[f.name] = s.toLowerCase();
        break;
      case "slug": {
        const src = s || String(fd.get(f.from ?? "title") ?? fd.get("name") ?? "");
        const slug = slugify(src).slice(0, 120);
        if (!slug) errors[f.name] = "Slug wajib diisi.";
        else values[f.name] = slug;
        break;
      }
      case "lines":
        values[f.name] = (typeof raw === "string" ? raw : "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 100).map((x) => x.slice(0, 500));
        break;
      case "rows": {
        const cols = f.cols ?? [];
        values[f.name] = (typeof raw === "string" ? raw : "")
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 50)
          .map((l) => {
            const parts = l.split("|").map((p) => p.trim());
            const o: Record<string, unknown> = {};
            cols.forEach((c, i) => {
              const [k, t] = c.split(":");
              const v = parts[i] ?? "";
              if (t === "bool") o[k] = /^(1|ya|yes|true|y)$/i.test(v);
              else if (t === "num") o[k] = v ? Number(v) : null;
              else if (v) o[k] = v.slice(0, 300);
            });
            return o;
          });
        break;
      }
      default: {
        const max = f.max ?? (f.type === "textarea" ? 20000 : 300);
        if (!s) { req(); values[f.name] = null; }
        else if (s.length > max) errors[f.name] = `Maksimal ${max} karakter.`;
        else values[f.name] = s;
      }
    }
  }
  return { values, errors };
}

/** Serialize a DB row into string form values for the client form. */
export function toFormValues(fields: FieldDef[], row: Record<string, unknown> | null): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const f of fields) {
    const v = row?.[f.name];
    if (f.type === "bool") out[f.name] = !!v;
    else if (v == null) out[f.name] = "";
    else if (f.type === "datetime" && v instanceof Date) out[f.name] = toDateTimeLocal(v);
    else if (f.type === "lines" && Array.isArray(v)) out[f.name] = v.join("\n");
    else if (f.type === "rows" && Array.isArray(v)) out[f.name] = v.map((o: Record<string, unknown>) => (f.cols ?? []).map((c) => { const x = o[c.split(":")[0]]; return x === true ? "ya" : x === false ? "" : String(x ?? ""); }).join(" | ").replace(/( \| )+$/, "")).join("\n");
    else out[f.name] = String(v);
  }
  return out;
}

