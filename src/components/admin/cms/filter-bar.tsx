"use client";
import Form from "next/form";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { inputClass } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type FilterField =
  | { type: "search"; name: string; placeholder?: string; label?: string }
  | { type: "select"; name: string; label: string; options: { value: string; label: string }[]; allLabel?: string }
  | { type: "date"; name: string; label: string }
  | { type: "text"; name: string; label: string; placeholder?: string };

/**
 * GET filter form for admin lists (client-side navigation via next/form).
 * Selects submit on change; the page param is dropped so results start at page 1.
 */
export function FilterBar({
  basePath,
  fields,
  values,
  hidden = {},
  className,
}: {
  basePath: string;
  fields: FilterField[];
  values: Record<string, string | undefined>;
  /** extra params to keep (e.g. a tab) */
  hidden?: Record<string, string | undefined>;
  className?: string;
}) {
  const active = fields.some((f) => !!values[f.name]);
  const resetQuery = new URLSearchParams(Object.entries(hidden).filter(([, v]) => !!v) as [string, string][]).toString();
  return (
    <Form action={basePath} replace className={cn("flex flex-wrap items-end gap-2.5 border-b border-line p-4", className)}>
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {fields.map((f) => {
        if (f.type === "search")
          return (
            <div key={f.name} className="min-w-[12rem] flex-1 basis-56">
              {f.label && <label className="mb-1 block text-xs font-medium text-muted" htmlFor={`f-${f.name}`}>{f.label}</label>}
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  id={`f-${f.name}`}
                  type="search"
                  name={f.name}
                  defaultValue={values[f.name] ?? ""}
                  placeholder={f.placeholder ?? "Cari…"}
                  aria-label={f.label ?? f.placeholder ?? "Cari"}
                  className={cn(inputClass, "h-10 py-2 pl-9")}
                />
              </div>
            </div>
          );
        if (f.type === "select")
          return (
            <div key={f.name} className="min-w-[9rem] basis-40">
              <label className="mb-1 block text-xs font-medium text-muted" htmlFor={`f-${f.name}`}>{f.label}</label>
              <select
                id={`f-${f.name}`}
                name={f.name}
                defaultValue={values[f.name] ?? ""}
                onChange={(e) => e.currentTarget.form?.requestSubmit()}
                className={cn(inputClass, "h-10 py-2 pr-8")}
              >
                <option value="">{f.allLabel ?? "Semua"}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          );
        return (
          <div key={f.name} className={f.type === "date" ? "basis-40" : "min-w-[10rem] basis-44"}>
            <label className="mb-1 block text-xs font-medium text-muted" htmlFor={`f-${f.name}`}>{f.label}</label>
            <input
              id={`f-${f.name}`}
              type={f.type}
              name={f.name}
              defaultValue={values[f.name] ?? ""}
              placeholder={f.type === "text" ? f.placeholder : undefined}
              className={cn(inputClass, "h-10 py-2")}
            />
          </div>
        );
      })}
      <div className="flex gap-2">
        <button type="submit" className={buttonClass("primary", "sm", "h-10")}>
          <Search className="size-4" aria-hidden /> Terapkan
        </button>
        {active && (
          <Link href={resetQuery ? `${basePath}?${resetQuery}` : basePath} className={buttonClass("ghost", "sm", "h-10")}>
            <X className="size-4" aria-hidden /> Reset
          </Link>
        )}
      </div>
    </Form>
  );
}
