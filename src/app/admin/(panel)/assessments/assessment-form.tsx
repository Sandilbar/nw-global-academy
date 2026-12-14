import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { toDateTimeLocal } from "@/lib/utils";
import type { assessments } from "@/db/schema";

type Opt = { value: string; label: string };
export function AssessmentForm({ action, courses, classes, value, redirectTo }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; courses: Opt[]; classes: Opt[]; value?: typeof assessments.$inferSelect; redirectTo?: string }) {
  return (
    <ActionForm action={action} redirectTo={redirectTo} className="grid gap-4 md:grid-cols-2">
      <Input name="title" label="Judul" required defaultValue={value?.title} placeholder="Quiz, Placement Test, Ujian Level…" className="md:col-span-2" />
      <Select name="courseId" label="Kursus" required options={courses} defaultValue={value?.courseId} placeholder="Pilih kursus…" />
      <Select name="classId" label="Khusus kelas" options={classes} defaultValue={value?.classId ?? ""} placeholder="Semua kelas di kursus ini" />
      <Textarea name="description" label="Petunjuk" rows={3} defaultValue={value?.description ?? ""} className="md:col-span-2" />
      <Input name="timeLimitMinutes" type="number" label="Batas waktu (menit)" hint="Kosongkan = tanpa batas" defaultValue={value?.timeLimitMinutes ?? ""} />
      <Input name="passingScore" type="number" label="Nilai lulus (%)" required defaultValue={value?.passingScore ?? 70} />
      <Input name="maxAttempts" type="number" label="Maks. percobaan" hint="Kosongkan = tidak terbatas" defaultValue={value?.maxAttempts ?? 1} />
      <Select name="status" label="Status" defaultValue={value?.status ?? "draft"} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "closed", label: "Ditutup" }]} />
      <Input name="availableFrom" type="datetime-local" label="Dibuka mulai" defaultValue={toDateTimeLocal(value?.availableFrom)} />
      <Input name="availableUntil" type="datetime-local" label="Ditutup pada" defaultValue={toDateTimeLocal(value?.availableUntil)} />
      <Checkbox name="randomizeQuestions" label="Acak urutan soal" defaultChecked={value?.randomizeQuestions ?? false} />
      <Checkbox name="showCorrectAnswers" label="Tampilkan kunci jawaban setelah dinilai" defaultChecked={value?.showCorrectAnswers ?? false} />
      <div className="md:col-span-2"><SubmitButton>Simpan</SubmitButton></div>
    </ActionForm>
  );
}
