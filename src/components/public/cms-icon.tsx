import { createElement } from "react";
import * as Lucide from "lucide-react";
import type { LucideIcon } from "lucide-react";

const NOT_ICONS = new Set(["Icon", "createLucideIcon", "LucideProvider", "useLucideContext", "icons"]);
const toPascal = (n: string) => n.trim().replace(/(^|[-_\s]+)([a-zA-Z0-9])/g, (_m, _s, c: string) => c.toUpperCase());

/** Resolve a lucide icon by name ("GraduationCap" or "graduation-cap"); unknown names fall back to Check. */
export function resolveIcon(name: string | null | undefined): LucideIcon {
  if (name) {
    for (const key of [name.trim(), toPascal(name)]) {
      if (NOT_ICONS.has(key)) continue;
      const c = (Lucide as unknown as Record<string, unknown>)[key];
      if (c && (typeof c === "function" || (typeof c === "object" && "$$typeof" in (c as object)))) return c as LucideIcon;
    }
  }
  return Lucide.Check;
}

export function CmsIcon({ name, className, strokeWidth = 1.5 }: { name: string | null | undefined; className?: string; strokeWidth?: number }) {
  return createElement(resolveIcon(name), { className, strokeWidth, "aria-hidden": true });
}
