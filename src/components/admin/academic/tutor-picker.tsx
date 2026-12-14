"use client";
import { useRef, useState } from "react";
import { useFormState } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { useRestoreAfterFormReset } from "./use-form-reset";

type Role = "lead" | "assistant";
export type TutorChoice = { id: string; name: string; status: string };

/** Multi-select of tutors with a role each. Submits JSON `[{tutorId, role}]` in a hidden input. */
export function TutorPicker({
  name = "tutors",
  tutors,
  defaultValue,
}: {
  name?: string;
  tutors: TutorChoice[];
  defaultValue?: { tutorId: string; role: Role }[];
}) {
  const ref = useRef<HTMLFieldSetElement>(null);
  useRestoreAfterFormReset(ref);
  const err = useFormState().fieldErrors?.[name];
  const [sel, setSel] = useState<Record<string, Role>>(() => Object.fromEntries((defaultValue ?? []).map((d) => [d.tutorId, d.role])));
  const value = JSON.stringify(Object.entries(sel).map(([tutorId, role]) => ({ tutorId, role })));

  return (
    <fieldset ref={ref} className="min-w-0">
      <legend className="text-sm font-medium text-navy-800">Tutor pengajar</legend>
      <p className="mt-0.5 text-xs text-muted">Centang tutor yang mengajar kelas ini dan pilih perannya. Tutor dengan akun login hanya melihat kelas yang diampu.</p>
      <input type="hidden" name={name} value={value} />
      {tutors.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-line-strong px-4 py-4 text-sm text-muted">Belum ada data tutor. Tambahkan tutor terlebih dahulu di menu Tutor.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
          {tutors.map((t) => {
            const checked = t.id in sel;
            return (
              <li key={t.id} className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-2.5", checked && "bg-sky-50/60")}>
                <label className="flex min-w-0 cursor-pointer items-center gap-3 text-sm font-medium text-navy-900">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSel((s) => {
                        const next = { ...s };
                        if (e.target.checked) next[t.id] = Object.values(s).includes("lead") ? "assistant" : "lead";
                        else delete next[t.id];
                        return next;
                      })
                    }
                    className="size-4.5 rounded border-line-strong accent-navy-800"
                  />
                  <span className="truncate">{t.name}</span>
                  {t.status !== "active" && <Badge>Nonaktif</Badge>}
                </label>
                {checked && (
                  <select
                    aria-label={`Peran ${t.name}`}
                    value={sel[t.id]}
                    onChange={(e) => setSel((s) => ({ ...s, [t.id]: e.target.value as Role }))}
                    className="h-9 rounded-lg border border-line-strong bg-white px-2.5 text-sm text-ink focus:border-royal-600 focus:outline-none"
                  >
                    <option value="lead">Tutor utama</option>
                    <option value="assistant">Asisten</option>
                  </select>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {err && (
        <p className="mt-1.5 text-sm text-danger-600" role="alert">
          {err}
        </p>
      )}
    </fieldset>
  );
}
