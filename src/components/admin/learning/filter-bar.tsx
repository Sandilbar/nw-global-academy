import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FilterSelect, type FilterOption } from "./filter-select";
import { filterFieldCls } from "./styles";

export type FilterDef = { name: string; label: string; value: string; options: FilterOption[]; allLabel?: string };

/**
 * GET filter bar (search + selects). Uses next/form → client-side navigation, keeps the URL as the
 * single source of truth. Changing a filter drops `page` (back to page 1).
 */
export function FilterBar({
  action,
  q,
  searchPlaceholder = "Cari…",
  filters = [],
  hidden = {},
  showSearch = true,
}: {
  action: string;
  q?: string;
  searchPlaceholder?: string;
  filters?: FilterDef[];
  /** extra params to keep (e.g. a fixed mode) */
  hidden?: Record<string, string>;
  showSearch?: boolean;
}) {
  const active = !!q || filters.some((f) => f.value);
  // remount when the URL state changes so uncontrolled inputs never show stale values (e.g. after "Reset")
  const stateKey = [q ?? "", ...filters.map((f) => f.value)].join("|");
  return (
    <div key={stateKey} className="border-b border-line p-4">
      <Form action={action} className="flex flex-wrap items-center gap-2" role="search">
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {showSearch && (
          <label className="relative min-w-[12rem] flex-1">
            <span className="sr-only">Cari</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input type="search" name="q" defaultValue={q} placeholder={searchPlaceholder} className={cn(filterFieldCls, "w-full pl-9")} />
          </label>
        )}
        {filters.map((f) => (
          <FilterSelect key={f.name} name={f.name} label={f.label} value={f.value} options={f.options} allLabel={f.allLabel} />
        ))}
        <button type="submit" className={buttonClass("secondary", "sm", "h-10")}>
          Terapkan
        </button>
        {active && (
          <Link href={action} className={buttonClass("ghost", "sm", "h-10")}>
            Reset
          </Link>
        )}
      </Form>
    </div>
  );
}
