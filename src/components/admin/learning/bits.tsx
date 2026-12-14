import Link from "next/link";
import { Card, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { iconBtnCls } from "./styles";

/** Icon-only link with an accessible label (table row actions). */
export function IconLink({ href, label, children, className }: { href: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn(iconBtnCls, className)} aria-label={label} title={label}>
      {children}
    </Link>
  );
}

/** Small "label: value" item for detail headers. */
export function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

/** Info / warning callout. */
export function Notice({ tone = "info", children, className }: { tone?: "info" | "warning" | "danger" | "success"; children: React.ReactNode; className?: string }) {
  const tones = {
    info: "border-sky-100 bg-sky-50 text-navy-800",
    warning: "border-warning-600/25 bg-warning-50 text-warning-600",
    danger: "border-danger-600/25 bg-danger-50 text-danger-600",
    success: "border-success-600/25 bg-success-50 text-success-600",
  };
  return <div className={cn("rounded-lg border p-3.5 text-sm", tones[tone], className)}>{children}</div>;
}

/** Generic list-page loading skeleton. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Memuat…">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Card>
        <div className="flex flex-wrap gap-2 border-b border-line p-4">
          <Skeleton className="h-10 min-w-[12rem] flex-1" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-1/5" />
              <Skeleton className="ml-auto h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** Detail/editor page loading skeleton. */
export function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat…">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-8 w-80" />
      </div>
      <div className="grid gap-6">
        <Card className="space-y-4 p-5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
        </Card>
        <Card className="space-y-3 p-5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      </div>
    </div>
  );
}
