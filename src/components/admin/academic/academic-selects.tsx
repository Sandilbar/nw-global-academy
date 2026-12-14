"use client";
import { useId, useRef, useState } from "react";
import { useFormState } from "@/components/ui/action-form";
import { cn } from "@/lib/utils";
import { fieldClass, labelClass } from "./styles";
import { useRestoreAfterFormReset } from "./use-form-reset";

export type ProgramOption = { id: string; name: string };
export type LevelOption = { id: string; programId: string; name: string };
export type ClassOption = {
  id: string;
  programId: string;
  levelId: string | null;
  name: string;
  batch: string | null;
  capacity: number;
  enrolled: number;
  status: string;
};

/**
 * Dependent selects: Program → Level → Class. Levels are filtered by program; classes by program and
 * level (classes without a level fit every level). Full classes are disabled (the server enforces
 * capacity again). Picking a class with a level fills the level automatically.
 */
export function AcademicSelects({
  programs,
  levels,
  classes,
  defaults,
  names = { program: "programId", level: "levelId", class: "classId" },
  withClass = true,
  programRequired = false,
  seatedClassId,
  className,
  labels = { program: "Program", level: "Level", class: "Kelas" },
}: {
  programs: ProgramOption[];
  levels: LevelOption[];
  classes?: ClassOption[];
  defaults?: { programId?: string | null; levelId?: string | null; classId?: string | null };
  names?: { program: string; level: string; class: string };
  withClass?: boolean;
  programRequired?: boolean;
  /** class the student already sits in (never shown as full) */
  seatedClassId?: string | null;
  className?: string;
  labels?: { program: string; level: string; class: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  useRestoreAfterFormReset(ref);
  const errors = useFormState().fieldErrors ?? {};
  const [programId, setProgramId] = useState(defaults?.programId ?? "");
  const [levelId, setLevelId] = useState(defaults?.levelId ?? "");
  const [classId, setClassId] = useState(defaults?.classId ?? "");

  const levelOpts = levels.filter((l) => l.programId === programId);
  const classOpts = (classes ?? []).filter(
    (c) =>
      c.programId === programId &&
      (!levelId || !c.levelId || c.levelId === levelId) &&
      (c.status === "planned" || c.status === "active" || c.id === defaults?.classId),
  );

  const onClass = (id: string) => {
    setClassId(id);
    const c = classOpts.find((x) => x.id === id);
    if (c?.levelId && !levelId) setLevelId(c.levelId);
  };

  return (
    <div ref={ref} className={cn("grid gap-4", withClass ? "sm:grid-cols-3" : "sm:grid-cols-2", className)}>
      <Field label={labels.program} required={programRequired} error={errors[names.program]}>
        {(id) => (
          <select
            id={id}
            name={names.program}
            value={programId}
            aria-invalid={!!errors[names.program]}
            onChange={(e) => {
              setProgramId(e.target.value);
              setLevelId("");
              setClassId("");
            }}
            className={cn(fieldClass, "pr-9")}
          >
            <option value="">{programRequired ? "— Pilih program —" : "— Tidak ada —"}</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={labels.level} error={errors[names.level]}>
        {(id) => (
          <select
            id={id}
            name={names.level}
            value={levelId}
            disabled={!programId}
            aria-invalid={!!errors[names.level]}
            onChange={(e) => {
              setLevelId(e.target.value);
              const c = classOpts.find((x) => x.id === classId);
              if (c?.levelId && c.levelId !== e.target.value) setClassId("");
            }}
            className={cn(fieldClass, "pr-9")}
          >
            <option value="">{programId ? (levelOpts.length ? "— Semua / belum ditentukan —" : "— Program ini belum punya level —") : "— Pilih program dulu —"}</option>
            {levelOpts.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {withClass && (
        <Field label={labels.class} error={errors[names.class]} hint={programId && !classOpts.length ? "Belum ada kelas aktif untuk pilihan ini." : undefined}>
          {(id) => (
            <select
              id={id}
              name={names.class}
              value={classId}
              disabled={!programId}
              aria-invalid={!!errors[names.class]}
              onChange={(e) => onClass(e.target.value)}
              className={cn(fieldClass, "pr-9")}
            >
              <option value="">{programId ? "— Tanpa kelas —" : "— Pilih program dulu —"}</option>
              {classOpts.map((c) => {
                const full = c.enrolled >= c.capacity && c.id !== seatedClassId;
                return (
                  <option key={c.id} value={c.id} disabled={full && c.id !== classId}>
                    {c.name}
                    {c.batch ? ` · ${c.batch}` : ""} ({c.enrolled}/{c.capacity}){full ? " — penuh" : ""}
                  </option>
                );
              })}
            </select>
          )}
        </Field>
      )}
    </div>
  );
}

function Field({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={labelClass}>
        {label} {required && <span className="text-danger-600">*</span>}
      </label>
      {children(id)}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && (
        <p className="mt-1.5 text-sm text-danger-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
