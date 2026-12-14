"use client";
import { cn } from "@/lib/utils";
import { filterFieldCls } from "./styles";

export type FilterOption = { value: string; label: string };

/** <select> for GET filter bars: submits its form on change (client navigation via next/form). */
export function FilterSelect({
  name,
  label,
  value,
  options,
  allLabel,
  className,
}: {
  name: string;
  label: string;
  value: string;
  options: FilterOption[];
  allLabel?: string;
  className?: string;
}) {
  return (
    <label className={cn("min-w-0", className)}>
      <span className="sr-only">{label}</span>
      <select
        name={name}
        defaultValue={value}
        aria-label={label}
        className={cn(filterFieldCls, "w-full max-w-[16rem] pr-8")}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        <option value="">{allLabel ?? `Semua ${label.toLowerCase()}`}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
