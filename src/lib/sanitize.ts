import "server-only";
import sanitizeHtml from "sanitize-html";

/** Hosts allowed for embedded iframes (video & learning embeds). */
export const EMBED_HOSTS = [
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
  "drive.google.com",
  "docs.google.com",
  "www.google.com", // maps embed
  "wordwall.net",
  "quizlet.com",
  "learningapps.org",
];

/** Sanitise rich-text HTML coming from the CMS editor before storing/rendering. */
export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return "";
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "mark", "sub", "sup",
      "blockquote", "code", "pre", "ul", "ol", "li", "a", "img", "figure", "figcaption",
      "table", "thead", "tbody", "tr", "th", "td", "span", "iframe",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      iframe: ["src", "width", "height", "allow", "allowfullscreen", "title", "loading"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
      "*": ["class"],
    },
    allowedClasses: { "*": ["text-left", "text-center", "text-right", "lead", "note", "tip"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    allowProtocolRelative: false,
    allowedIframeHostnames: EMBED_HOSTS,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          ...(attribs.href && /^https?:/i.test(attribs.href) ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {}),
        },
      }),
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
    },
  });
}

/** Strip all tags (for excerpts, meta descriptions, plain text fields). */
export function toPlainText(html: string | null | undefined, max?: number): string {
  const t = sanitizeHtml(html || "", { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
  return max && t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

/** Validate an external URL (http/https only). Returns normalised URL or null. */
export function safeUrl(input: string | null | undefined): string | null {
  if (!input) return null;
  try {
    const u = new URL(input.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Convert a YouTube/Vimeo/Google Drive share URL into an embeddable URL on a whitelisted host, else null. */
export function toEmbedUrl(input: string | null | undefined): string | null {
  const url = safeUrl(input);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^m\./, "");
  if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
  if (host.endsWith("youtube.com")) {
    const id = u.searchParams.get("v") || u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]+)/)?.[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = u.pathname.match(/\/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "drive.google.com") {
    const id = u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] || u.searchParams.get("id");
    return id ? `https://drive.google.com/file/d/${id}/preview` : null;
  }
  return EMBED_HOSTS.includes(u.hostname) ? url : null;
}
