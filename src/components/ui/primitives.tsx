import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn, initials } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border border-line bg-white shadow-soft", className)} {...props} />;
}

export function CardHeader({ title, description, actions, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-navy-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const tones = {
  neutral: "bg-paper text-muted ring-line-strong",
  navy: "bg-sky-50 text-navy-800 ring-sky-100",
  gold: "bg-gold-100 text-gold-600 ring-gold-300/60",
  success: "bg-success-50 text-success-600 ring-success-600/20",
  warning: "bg-warning-50 text-warning-600 ring-warning-600/20",
  danger: "bg-danger-50 text-danger-600 ring-danger-600/20",
  info: "bg-sky-50 text-royal-600 ring-royal-600/20",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}

/** Consistent status → label/tone mapping across admin & student areas (Indonesian labels). */
const STATUS: Record<string, [string, Tone]> = {
  draft: ["Draft", "neutral"],
  published: ["Published", "success"],
  scheduled: ["Terjadwal", "info"],
  archived: ["Diarsipkan", "neutral"],
  closed: ["Ditutup", "warning"],
  active: ["Aktif", "success"],
  inactive: ["Nonaktif", "neutral"],
  graduated: ["Lulus", "gold"],
  planned: ["Direncanakan", "info"],
  completed: ["Selesai", "success"],
  cancelled: ["Dibatalkan", "danger"],
  suspended: ["Ditangguhkan", "warning"],
  used: ["Sudah dipakai", "navy"],
  revoked: ["Dicabut", "danger"],
  expired: ["Kedaluwarsa", "warning"],
  not_started: ["Belum dikerjakan", "neutral"],
  submitted: ["Dikumpulkan", "info"],
  reviewed: ["Sudah dinilai", "success"],
  revision_required: ["Perlu revisi", "warning"],
  in_progress: ["Sedang berjalan", "info"],
  graded: ["Dinilai", "success"],
  new: ["Baru", "gold"],
  rescheduled: ["Dijadwal ulang", "warning"],
  done: ["Selesai", "success"],
};
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const [label, tone] = STATUS[status] ?? [status, "neutral" as Tone];
  return (
    <Badge tone={tone} className={className}>
      {label}
    </Badge>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-sky-50 text-navy-700">{icon ?? <Inbox className="size-5" />}</div>
      <p className="font-display text-base font-semibold text-navy-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-line/70", className)} aria-hidden />;
}

export function PageHeader({ title, description, actions, breadcrumb }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; breadcrumb?: { label: string; href?: string }[] }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-sm text-muted">
            {breadcrumb.map((b, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
                {b.href ? (
                  <Link href={b.href} className="hover:text-navy-800">
                    {b.label}
                  </Link>
                ) : (
                  <span className="text-navy-800">{b.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-bold text-navy-900 sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Responsive table wrapper: horizontal scroll on small screens. */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("-mx-px overflow-x-auto", className)}>
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}
export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("border-b border-line bg-paper px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase", className)}>{children}</th>;
}
export function Td({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn("border-b border-line px-4 py-3 align-middle", className)}>
      {children}
    </td>
  );
}

/** Link-based pagination preserving other query params. */
export function Pagination({ page, perPage, total, basePath, params = {}, unit = "data" }: { page: number; perPage: number; total: number; basePath: string; params?: Record<string, string | undefined>; unit?: string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return <p className="px-4 py-3 text-sm text-muted">{total} {unit}</p>;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("page", String(p));
    return `${basePath}?${q.toString()}`;
  };
  const cls = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-line px-3 text-sm";
  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" aria-label="Pagination">
      <p className="text-sm text-muted">
        Halaman {page} dari {pages} · {total} {unit}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link className={cn(cls, "hover:bg-sky-50")} href={href(page - 1)} aria-label="Sebelumnya">
            <ChevronLeft className="size-4" />
          </Link>
        ) : (
          <span className={cn(cls, "opacity-40")}><ChevronLeft className="size-4" /></span>
        )}
        {page < pages ? (
          <Link className={cn(cls, "hover:bg-sky-50")} href={href(page + 1)} aria-label="Berikutnya">
            <ChevronRight className="size-4" />
          </Link>
        ) : (
          <span className={cn(cls, "opacity-40")}><ChevronRight className="size-4" /></span>
        )}
      </div>
    </nav>
  );
}

export function Avatar({ name, src, size = 40, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} width={size} height={size} className={cn("shrink-0 rounded-full object-cover", className)} style={{ width: size, height: size }} />;
  return (
    <span className={cn("inline-grid shrink-0 place-items-center rounded-full bg-navy-800 font-semibold text-gold-300", className)} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-sky-50", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "Progress"}>
      <div className="h-full rounded-full bg-gradient-to-r from-royal-600 to-sky-400 transition-all" style={{ width: `${v}%` }} />
    </div>
  );
}

export function StatCard({ label, value, icon, hint, href }: { label: string; value: React.ReactNode; icon?: React.ReactNode; hint?: React.ReactNode; href?: string }) {
  const body = (
    <Card className={cn("flex items-start gap-4 p-5", href && "transition hover:-translate-y-0.5 hover:shadow-lift")}>
      {icon && <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-sky-50 text-navy-800">{icon}</div>}
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 font-display text-2xl font-bold text-navy-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** Renders sanitized HTML from the database (always sanitize on write with sanitizeRichText). */
export function Prose({ html, className }: { html: string | null | undefined; className?: string }) {
  if (!html) return null;
  return <div className={cn("prose-nw", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
