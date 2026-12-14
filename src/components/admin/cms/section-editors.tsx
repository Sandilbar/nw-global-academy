"use client";
import { useId } from "react";
import * as Icons from "lucide-react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { inputClass } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ICON_SUGGESTIONS } from "./sections";

export type Cta = { label: string; href: string };
export type Item = { icon: string; title: string; text: string };

const LucideMap = Icons as unknown as Record<string, React.ComponentType<{ className?: string }> | undefined>;
export function iconExists(name: string) {
  return !!name && /^[A-Z][A-Za-z0-9]+$/.test(name) && typeof LucideMap[name] === "object";
}

export function IconPreview({ name, className }: { name: string; className?: string }) {
  const Icon = iconExists(name) ? LucideMap[name]! : Icons.CircleHelp;
  return <Icon className={cn("size-5", !iconExists(name) && "text-muted/60", className)} />;
}

function Label({ htmlFor, children, hint }: { htmlFor?: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-navy-800">
        {children}
      </label>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function RowControls({ index, length, onMove, onRemove, label }: { index: number; length: number; onMove: (d: -1 | 1) => void; onRemove: () => void; label: string }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button variant="ghost" size="sm" className="w-8 px-0" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Naikkan ${label}`} title="Naikkan">
        <ArrowUp className="size-4" />
      </Button>
      <Button variant="ghost" size="sm" className="w-8 px-0" disabled={index === length - 1} onClick={() => onMove(1)} aria-label={`Turunkan ${label}`} title="Turunkan">
        <ArrowDown className="size-4" />
      </Button>
      <Button variant="ghost" size="sm" className="w-8 px-0 text-danger-600 hover:bg-danger-50" onClick={onRemove} aria-label={`Hapus ${label}`} title="Hapus">
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

/** Button label + link pair. Leave both empty to hide the button. */
export function CtaEditor({ label, value, onChange, hint }: { label: string; value: Cta | null | undefined; onChange: (v: Cta) => void; hint?: string }) {
  const id = useId();
  const v = value ?? { label: "", href: "" };
  return (
    <fieldset className="rounded-lg border border-line p-4">
      <legend className="px-1 text-sm font-semibold text-navy-800">{label}</legend>
      {hint && <p className="mb-3 text-xs text-muted">{hint}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${id}-l`}>Teks tombol</Label>
          <input id={`${id}-l`} className={inputClass} maxLength={60} value={v.label} onChange={(e) => onChange({ ...v, label: e.target.value })} placeholder="mis. Lihat program" />
        </div>
        <div>
          <Label htmlFor={`${id}-h`}>Tautan</Label>
          <input id={`${id}-h`} className={inputClass} maxLength={500} value={v.href} onChange={(e) => onChange({ ...v, href: e.target.value })} placeholder="/programs atau https://wa.me/…" />
        </div>
      </div>
    </fieldset>
  );
}

/** Editable list of short strings (badges, points, mission). */
export function StringListEditor({
  label,
  hint,
  values,
  onChange,
  placeholder,
  max = 12,
  maxLength = 200,
  multiline = false,
  addLabel = "Tambah baris",
}: {
  label: string;
  hint?: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  max?: number;
  maxLength?: number;
  multiline?: boolean;
  addLabel?: string;
}) {
  return (
    <fieldset className="rounded-lg border border-line p-4">
      <legend className="px-1 text-sm font-semibold text-navy-800">{label}</legend>
      {hint && <p className="mb-3 text-xs text-muted">{hint}</p>}
      {values.length === 0 && <p className="mb-3 text-sm text-muted">Belum ada isi.</p>}
      <ol className="space-y-2">
        {values.map((v, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="mt-2.5 w-5 shrink-0 text-right text-xs text-muted">{i + 1}.</span>
            {multiline ? (
              <textarea
                className={cn(inputClass, "min-h-[4.5rem] resize-y")}
                rows={2}
                maxLength={maxLength}
                value={v}
                placeholder={placeholder}
                aria-label={`${label} ${i + 1}`}
                onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ) : (
              <input
                className={inputClass}
                maxLength={maxLength}
                value={v}
                placeholder={placeholder}
                aria-label={`${label} ${i + 1}`}
                onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
              />
            )}
            <RowControls index={i} length={values.length} label={`baris ${i + 1}`} onMove={(d) => onChange(move(values, i, d))} onRemove={() => onChange(values.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="sm" className="mt-3" disabled={values.length >= max} onClick={() => onChange([...values, ""])}>
        <Plus className="size-4" /> {addLabel}
      </Button>
      {values.length >= max && <p className="mt-1 text-xs text-muted">Maksimal {max} baris.</p>}
    </fieldset>
  );
}

/** Repeater for {icon, title, text} cards (highlights / features). */
export function ItemsEditor({ items, onChange, max = 12 }: { items: Item[]; onChange: (v: Item[]) => void; max?: number }) {
  const listId = useId();
  const set = (i: number, patch: Partial<Item>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <fieldset className="rounded-lg border border-line p-4">
      <legend className="px-1 text-sm font-semibold text-navy-800">Daftar poin / kartu</legend>
      <p className="mb-3 text-xs text-muted">
        Ikon memakai nama ikon{" "}
        <a href="https://lucide.dev/icons/" target="_blank" rel="noopener noreferrer" className="text-royal-600 underline">
          Lucide
        </a>{" "}
        (mis. Users, GraduationCap). Pilih dari saran atau ketik nama ikon.
      </p>
      <datalist id={listId}>
        {ICON_SUGGESTIONS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {items.length === 0 && <p className="mb-3 text-sm text-muted">Belum ada item.</p>}
      <ol className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="rounded-lg border border-line bg-paper p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-medium text-navy-800">
                <span className="grid size-8 place-items-center rounded-lg bg-white text-navy-800 ring-1 ring-line">
                  <IconPreview name={it.icon} className="size-4" />
                </span>
                Item {i + 1}
              </span>
              <RowControls index={i} length={items.length} label={`item ${i + 1}`} onMove={(d) => onChange(move(items, i, d))} onRemove={() => onChange(items.filter((_, j) => j !== i))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
              <div>
                <Label htmlFor={`${listId}-i${i}`}>Ikon</Label>
                <input id={`${listId}-i${i}`} list={listId} className={inputClass} maxLength={40} value={it.icon} onChange={(e) => set(i, { icon: e.target.value.trim() })} placeholder="Users" />
                {it.icon && !iconExists(it.icon) && <p className="mt-1 text-xs text-warning-600">Ikon tidak dikenali.</p>}
              </div>
              <div>
                <Label htmlFor={`${listId}-t${i}`}>Judul *</Label>
                <input id={`${listId}-t${i}`} className={inputClass} maxLength={80} value={it.title} onChange={(e) => set(i, { title: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor={`${listId}-x${i}`}>Teks</Label>
                <textarea id={`${listId}-x${i}`} className={cn(inputClass, "resize-y")} rows={2} maxLength={400} value={it.text} onChange={(e) => set(i, { text: e.target.value })} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="sm" className="mt-3" disabled={items.length >= max} onClick={() => onChange([...items, { icon: "", title: "", text: "" }])}>
        <Plus className="size-4" /> Tambah item
      </Button>
    </fieldset>
  );
}
