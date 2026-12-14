import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { isExternal } from "./cms";

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10", className)}>{children}</div>;
}

export type Tone = "light" | "dark";

export function Eyebrow({ children, tone = "light", className }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-3 text-[0.72rem] font-semibold tracking-[0.22em] uppercase",
        tone === "dark" ? "text-gold-300" : "text-navy-700",
        className,
      )}
    >
      <span aria-hidden className="h-px w-8 bg-gold-500" />
      {children}
    </p>
  );
}

export const h2Class = "font-display text-[2rem] leading-[1.08] font-bold tracking-[-0.025em] sm:text-4xl lg:text-[2.9rem]";

/** Editorial section header. layout "split" = title left, subtitle right (asymmetric). */
export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  id,
  tone = "light",
  layout = "split",
  action,
  className,
}: {
  eyebrow?: string | null;
  title?: string | null;
  subtitle?: string | null;
  id?: string;
  tone?: Tone;
  layout?: "split" | "stack";
  action?: React.ReactNode;
  className?: string;
}) {
  if (!title && !eyebrow && !subtitle) return null;
  const dark = tone === "dark";
  const heading = (
    <>
      {eyebrow && <Eyebrow tone={tone}>{eyebrow}</Eyebrow>}
      {title && (
        <h2 id={id} className={cn(h2Class, eyebrow && "mt-5", dark ? "text-white" : "text-navy-900")}>
          {title}
        </h2>
      )}
    </>
  );
  const sub = subtitle && <p className={cn("text-lg leading-relaxed", dark ? "text-white/72" : "text-ink/75")}>{subtitle}</p>;
  if (layout === "stack")
    return (
      <div className={cn("max-w-3xl", className)}>
        {heading}
        {sub && <div className="mt-5">{sub}</div>}
        {action && <div className="mt-8">{action}</div>}
      </div>
    );
  return (
    <div className={cn("grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-12", className)}>
      <div className="lg:col-span-7">{heading}</div>
      {(sub || action) && (
        <div className="lg:col-span-5">
          {sub}
          {action && <div className={cn(sub && "mt-6")}>{action}</div>}
        </div>
      )}
    </div>
  );
}

/** Text link with animated underline + arrow. */
export function TextLink({ href, children, tone = "light", className }: { href: string; children: React.ReactNode; tone?: Tone; className?: string }) {
  const cls = cn(
    "group/tl inline-flex min-h-11 items-center gap-2 text-[0.95rem] font-semibold",
    tone === "dark" ? "text-white" : "text-navy-900",
    className,
  );
  const inner = (
    <>
      <span className="relative after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-gold-500 after:transition-transform after:duration-300 group-hover/tl:after:scale-x-100">
        {children}
      </span>
      <ArrowRight className="size-4 transition-transform duration-300 group-hover/tl:translate-x-1" aria-hidden />
    </>
  );
  return isExternal(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

export type Crumb = { label: string; href?: string };
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("text-sm text-ink/70", className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((b, i) => (
          <li key={i} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-ink/40" aria-hidden />}
            {b.href ? (
              <Link href={b.href} className="rounded-sm hover:text-navy-900 hover:underline hover:underline-offset-4">
                {b.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-medium text-navy-900">
                {b.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Pill({ children, className, tone = "light" }: { children: React.ReactNode; className?: string; tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide whitespace-nowrap ring-1 ring-inset",
        tone === "dark" ? "bg-white/8 text-white ring-white/15" : "bg-white text-navy-800 ring-line-strong",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Decorative crest-like circles used on dark surfaces. */
export function Orbits({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute -top-48 -right-48 -z-10", className)}>
      <div className="size-[38rem] rounded-full border border-white/[0.07]" />
      <div className="absolute inset-20 rounded-full border border-white/[0.06]" />
      <div className="absolute inset-40 rounded-full border border-gold-500/20" />
    </div>
  );
}
