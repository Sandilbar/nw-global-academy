/** Pure helpers for reading loosely-typed CMS data (page_sections.data etc.). Safe on server & client. */
import { whatsappLink, type SiteSettings } from "@/lib/settings-defaults";

export function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

export function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((s) => s.trim()) : [];
}

export function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** Allow only relative paths, in-page anchors and http(s)/mailto/tel URLs. */
export function safeHref(h: string | null | undefined): string | null {
  if (!h) return null;
  const s = h.trim();
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (s.startsWith("#")) return s;
  try {
    const u = new URL(s);
    return ["http:", "https:", "mailto:", "tel:"].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** http(s) only — for images & social links. */
export function safeHttpUrl(h: string | null | undefined): string | null {
  const s = safeHref(h);
  return s && /^https?:\/\//i.test(s) ? s : null;
}

export function isExternal(href: string) {
  return /^(https?:|mailto:|tel:)/i.test(href);
}

export type Cta = { label: string; href: string };
export function cta(v: unknown): Cta | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const label = str(o.label);
  const href = safeHref(str(o.href));
  return label && href ? { label, href } : null;
}

export type FeatureItem = { icon: string | null; title: string; text: string | null };
export function featureItems(v: unknown): FeatureItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const o = x as Record<string, unknown>;
      const title = str(o.title);
      return title ? { icon: str(o.icon), title, text: str(o.text) } : null;
    })
    .filter((x): x is FeatureItem => !!x);
}

export function anchorId(v: unknown): string | undefined {
  const s = str(v);
  return s ? s.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 60) : undefined;
}

export function isWhatsAppHref(href: string) {
  try {
    const host = new URL(href).hostname.replace(/^www\./, "");
    return host === "wa.me" || host === "api.whatsapp.com" || host === "web.whatsapp.com";
  } catch {
    return false;
  }
}

/** Rewrites wa.me links stored in CMS content to the CURRENT WhatsApp number from settings (keeps the message). */
export function withWhatsApp(href: string, s: SiteSettings): string {
  if (!isWhatsAppHref(href) || !s.whatsappNumber.replace(/\D/g, "")) return href;
  const text = new URL(href).searchParams.get("text");
  return whatsappLink(s, text ?? undefined);
}

export function readingMinutes(plainText: string) {
  const words = plainText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function handleFromUrl(url: string) {
  try {
    const seg = new URL(url).pathname.split("/").filter(Boolean)[0];
    return seg ? `@${seg.replace(/^@/, "")}` : url;
  } catch {
    return url;
  }
}
