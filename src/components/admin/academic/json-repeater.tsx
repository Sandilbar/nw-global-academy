"use client";
import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useFormState } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fieldClass, labelClass } from "./styles";
import { useRestoreAfterFormReset } from "./use-form-reset";

export type RepeaterField = {
  key: string;
  label: string;
  type?: "text" | "email" | "url" | "tel" | "textarea" | "select" | "checkbox";
  placeholder?: string;
  options?: { value: string; label: string }[];
  required?: boolean;
  /** grid span, e.g. "sm:col-span-2" */
  span?: string;
  maxLength?: number;
};

type Value = string | boolean;
type Row = { key: number; values: Record<string, Value> };

/**
 * Repeater for small lists of objects (guardians, FAQ, education, certifications, social links…).
 * Submits ONE hidden input `name` containing a JSON array; the server parses it with zod
 * (see `zJsonArray`). Field errors are read from `${name}.${index}.${field}`.
 */
export function JsonRepeater({
  name,
  label,
  description,
  fields,
  defaultValue,
  addLabel = "Tambah",
  emptyText = "Belum ada data.",
  max = 20,
  itemLabel,
}: {
  name: string;
  label: string;
  description?: string;
  fields: RepeaterField[];
  defaultValue?: Record<string, unknown>[] | null;
  addLabel?: string;
  emptyText?: string;
  max?: number;
  /** e.g. "Wali" → "Wali 1", "Wali 2" */
  itemLabel?: string;
}) {
  const ref = useRef<HTMLFieldSetElement>(null);
  useRestoreAfterFormReset(ref);
  const baseId = useId();
  const errors = useFormState().fieldErrors ?? {};

  const blank = (): Record<string, Value> => {
    const v: Record<string, Value> = {};
    for (const f of fields) v[f.key] = f.type === "checkbox" ? false : f.type === "select" ? (f.options?.[0]?.value ?? "") : "";
    return v;
  };
  // initial keys are the indexes (identical on server & client → no hydration mismatch); new rows continue from there
  const nextKey = useRef(defaultValue?.length ?? 0);
  const [rows, setRows] = useState<Row[]>(() =>
    (defaultValue ?? []).map((d, i) => {
      const values = blank();
      for (const f of fields) {
        const raw = d?.[f.key];
        values[f.key] = f.type === "checkbox" ? raw === true : raw === null || raw === undefined ? values[f.key] : String(raw);
      }
      return { key: i, values };
    }),
  );

  const update = (i: number, key: string, value: Value) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, values: { ...r.values, [key]: value } } : r)));
  const move = (i: number, dir: -1 | 1) =>
    setRows((rs) => {
      const j = i + dir;
      if (j < 0 || j >= rs.length) return rs;
      const copy = [...rs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const remove = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i));
  const add = () => {
    if (rows.length >= max) return;
    const key = nextKey.current++;
    setRows((rs) => [...rs, { key, values: blank() }]);
  };

  const json = JSON.stringify(rows.map((r) => r.values));
  const topError = errors[name];

  return (
    <fieldset ref={ref} className="min-w-0">
      <legend className="text-sm font-medium text-navy-800">{label}</legend>
      {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      <input type="hidden" name={name} value={json} />
      <div className="mt-3 space-y-3">
        {rows.length === 0 && <p className="rounded-lg border border-dashed border-line-strong px-4 py-5 text-center text-sm text-muted">{emptyText}</p>}
        {rows.map((row, i) => (
          <div key={row.key} className="rounded-lg border border-line bg-paper/60 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                {itemLabel ?? label} {i + 1}
              </p>
              <div className="flex items-center gap-1">
                <IconButton label="Pindah ke atas" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="size-4" />
                </IconButton>
                <IconButton label="Pindah ke bawah" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="size-4" />
                </IconButton>
                <IconButton label="Hapus baris" danger onClick={() => remove(i)}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => {
                const id = `${baseId}-${row.key}-${f.key}`;
                const err = errors[`${name}.${i}.${f.key}`];
                const value = row.values[f.key];
                if (f.type === "checkbox") {
                  return (
                    <label key={f.key} htmlFor={id} className={cn("flex items-center gap-2.5 self-end py-2 text-sm font-medium text-navy-800", f.span)}>
                      <input id={id} type="checkbox" checked={value === true} onChange={(e) => update(i, f.key, e.target.checked)} className="size-4.5 rounded border-line-strong accent-navy-800" />
                      {f.label}
                    </label>
                  );
                }
                return (
                  <div key={f.key} className={cn("min-w-0", f.span)}>
                    <label htmlFor={id} className={labelClass}>
                      {f.label} {f.required && <span className="text-danger-600">*</span>}
                    </label>
                    {f.type === "textarea" ? (
                      <textarea
                        id={id}
                        rows={3}
                        value={String(value ?? "")}
                        maxLength={f.maxLength}
                        placeholder={f.placeholder}
                        aria-invalid={!!err}
                        onChange={(e) => update(i, f.key, e.target.value)}
                        className={cn(fieldClass, "resize-y", err && "border-danger-600")}
                      />
                    ) : f.type === "select" ? (
                      <select id={id} value={String(value ?? "")} aria-invalid={!!err} onChange={(e) => update(i, f.key, e.target.value)} className={cn(fieldClass, "pr-9", err && "border-danger-600")}>
                        {(f.options ?? []).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={id}
                        type={f.type ?? "text"}
                        value={String(value ?? "")}
                        maxLength={f.maxLength}
                        placeholder={f.placeholder}
                        aria-invalid={!!err}
                        onChange={(e) => update(i, f.key, e.target.value)}
                        className={cn(fieldClass, err && "border-danger-600")}
                      />
                    )}
                    {err && (
                      <p className="mt-1.5 text-sm text-danger-600" role="alert">
                        {err}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {topError && (
        <p className="mt-2 text-sm text-danger-600" role="alert">
          {topError}
        </p>
      )}
      {rows.length < max && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={add}>
          <Plus className="size-4" /> {addLabel}
        </Button>
      )}
    </fieldset>
  );
}

function IconButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-md text-muted transition hover:bg-sky-50 hover:text-navy-800 disabled:pointer-events-none disabled:opacity-30",
        danger && "hover:bg-danger-50 hover:text-danger-600",
      )}
    >
      {children}
    </button>
  );
}
