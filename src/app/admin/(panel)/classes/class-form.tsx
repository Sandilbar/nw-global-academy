import { ActionForm } from "@/components/ui/action-form";
import { Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { AcademicSelects, type LevelOption, type ProgramOption } from "@/components/admin/academic/academic-selects";
import { TutorPicker, type TutorChoice } from "@/components/admin/academic/tutor-picker";
import type { ActionState } from "@/lib/action-state";

type C = { name: string; programId: string; levelId: string | null; batch: string | null; capacity: number; startDate: string | null; endDate: string | null; scheduleNote: string | null; location: string | null; status: string };

export function ClassForm({ action, programs, levels, tutors, value, tutorValue, defaultCapacity, redirectTo, disabled }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; programs: ProgramOption[]; levels: LevelOption[]; tutors: TutorChoice[]; value?: C; tutorValue?: { tutorId: string; role: "lead" | "assistant" }[]; defaultCapacity: number; redirectTo?: string; disabled?: boolean }) {
  return (
    <ActionForm action={action} redirectTo={redirectTo} className="grid gap-4 md:grid-cols-2">
      <fieldset disabled={disabled} className="contents">
        <Input name="name" label="Nama kelas" required defaultValue={value?.name} className="md:col-span-2" placeholder="mis. Junior A — Batch Jan 2027" />
        <AcademicSelects programs={programs} levels={levels} withClass={false} programRequired defaults={value} className="md:col-span-2" />
        <Input name="batch" label="Batch" defaultValue={value?.batch ?? ""} />
        <Input name="capacity" type="number" min={1} max={100} label="Kapasitas" required defaultValue={value?.capacity ?? defaultCapacity} />
        <Input name="startDate" type="date" label="Mulai" defaultValue={value?.startDate ?? ""} />
        <Input name="endDate" type="date" label="Selesai" defaultValue={value?.endDate ?? ""} />
        <Input name="scheduleNote" label="Catatan jadwal" placeholder="mis. Senin & Rabu 16.00–17.30 WITA" defaultValue={value?.scheduleNote ?? ""} />
        <Input name="location" label="Lokasi / link kelas" defaultValue={value?.location ?? ""} />
        <Select name="status" label="Status" defaultValue={value?.status ?? "planned"} options={[{ value: "planned", label: "Direncanakan" }, { value: "active", label: "Aktif" }, { value: "completed", label: "Selesai" }, { value: "cancelled", label: "Dibatalkan" }]} />
        <div className="md:col-span-2"><p className="mb-2 text-sm font-medium text-navy-900">Tutor</p><TutorPicker tutors={tutors} defaultValue={tutorValue} /></div>
        {!disabled && <div className="md:col-span-2"><SubmitButton>Simpan kelas</SubmitButton></div>}
      </fieldset>
    </ActionForm>
  );
}
