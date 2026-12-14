import Link from "next/link";
import { Search } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { compactFieldClass } from "./styles";

/**
 * GET filter bar for admin lists (server component — works without JS).
 * Submitting drops `page`, so results always start at page 1.
 */
export function FilterForm({
  action,
  q,
  qPlaceholder = "Cari…",
  resetHref,
  active,
  children,
  hideSearch,
}: {
  action: string;
  q?: string;
  qPlaceholder?: string;
  resetHref: string;
  /** show the reset link */
  active?: boolean;
  children?: React.ReactNode;
  hideSearch?: boolean;
}) {
  return (
    <form method="get" action={action} className="flex flex-wrap items-end gap-2 border-b border-line p-4" role="search">
      {!hideSearch && (
        <label className="relative min-w-[200px] flex-[2_1_220px]">
          <span className="sr-only">Pencarian</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" name="q" defaultValue={q} placeholder={qPlaceholder} className={cn(compactFieldClass, "pl-9")} />
        </label>
      )}
      {children}
      <div className="flex gap-2">
        <button type="submit" className={buttonClass("primary", "sm", "h-10")}>
          Terapkan
        </button>
        {active && (
          <Link href={resetHref} className={buttonClass("ghost", "sm", "h-10")}>
            Reset
          </Link>
        )}
      </div>
    </form>
  );
}

export function FilterSelect({
  name,
  label,
  value,
  options,
  placeholder,
  className,
}: {
  name: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={cn("min-w-[150px] flex-[1_1_160px]", className)}>
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <select name={name} defaultValue={value ?? ""} className={cn(compactFieldClass, "pr-8")}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterInput({
  name,
  label,
  value,
  type = "text",
  placeholder,
  className,
}: {
  name: string;
  label: string;
  value?: string;
  type?: "text" | "date";
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={cn("min-w-[140px] flex-[1_1_150px]", className)}>
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <input type={type} name={name} defaultValue={value} placeholder={placeholder} className={compactFieldClass} />
    </label>
  );
}
