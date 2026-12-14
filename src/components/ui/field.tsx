"use client";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { useFormState } from "./action-form";

export const inputClass =
  "block w-full rounded-lg border border-line-strong bg-white px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-muted/70 shadow-[inset_0_1px_1px_rgb(11_25_48/0.03)] transition focus:border-royal-600 focus:ring-3 focus:ring-royal-600/15 focus:outline-none disabled:bg-paper disabled:text-muted aria-[invalid=true]:border-danger-600";

type Common = { label?: string; name: string; hint?: string; required?: boolean; className?: string };

function Wrapper({ id, label, hint, required, name, className, children }: Common & { id: string; children: React.ReactNode }) {
  const err = useFormState().fieldErrors?.[name];
  return (
    <div className={cn("min-w-0", className)}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-navy-800">
          {label} {required && <span className="text-danger-600">*</span>}
        </label>
      )}
      {children}
      {hint && !err && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {err && (
        <p className="mt-1.5 text-sm text-danger-600" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

export function Input({ label, hint, className, name, required, ...props }: Common & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const id = useId();
  const err = useFormState().fieldErrors?.[name];
  return (
    <Wrapper id={id} label={label} hint={hint} required={required} name={name} className={className}>
      <input id={id} name={name} required={required} aria-invalid={!!err} className={inputClass} {...props} />
    </Wrapper>
  );
}

export function Textarea({ label, hint, className, name, required, rows = 4, ...props }: Common & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const id = useId();
  const err = useFormState().fieldErrors?.[name];
  return (
    <Wrapper id={id} label={label} hint={hint} required={required} name={name} className={className}>
      <textarea id={id} name={name} rows={rows} required={required} aria-invalid={!!err} className={cn(inputClass, "resize-y")} {...props} />
    </Wrapper>
  );
}

export function Select({
  label,
  hint,
  className,
  name,
  required,
  options,
  placeholder,
  ...props
}: Common & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "name"> & { options: { value: string; label: string }[]; placeholder?: string }) {
  const id = useId();
  const err = useFormState().fieldErrors?.[name];
  return (
    <Wrapper id={id} label={label} hint={hint} required={required} name={name} className={className}>
      <select id={id} name={name} required={required} aria-invalid={!!err} className={cn(inputClass, "pr-9")} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrapper>
  );
}

export function Checkbox({ label, name, hint, className, ...props }: Common & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "type">) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <input id={id} type="checkbox" name={name} className="mt-0.5 size-4.5 rounded border-line-strong accent-navy-800" {...props} />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-navy-800">
          {label}
        </label>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}
