import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { FileUpload } from "@/components/ui/file-upload";
import type { ActionState } from "@/lib/action-state";
import { toDateTimeLocal } from "@/lib/utils";
import type { assignments } from "@/db/schema";

type Opt = { value: string; label: string };
export function AssignmentForm({ action, courses, modules, lessons, classes, value, redirectTo }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; courses: Opt[]; modules: Opt[]; lessons: Opt[]; classes: Opt[]; value?: typeof assignments.$inferSelect; redirectTo?: string }) {
  const types = value?.submissionTypes ?? ["text", "file"];
  return (
    <ActionForm action={action} redirectTo={redirectTo} className="grid gap-4 md:grid-cols-2">
      <Input name="title" label="Judul tugas" required defaultValue={value?.title} className="md:col-span-2" />
      <Select name="courseId" label="Kursus" required options={courses} defaultValue={value?.courseId} placeholder="Pilih kursus…" />
      <Select name="classId" label="Khusus kelas" options={classes} defaultValue={value?.classId ?? ""} placeholder="Semua kelas di kursus ini" />
      <Select name="moduleId" label="Modul (opsional)" options={modules} defaultValue={value?.moduleId ?? ""} placeholder="—" />
      <Select name="lessonId" label="Materi terkait (opsional)" options={lessons} defaultValue={value?.lessonId ?? ""} placeholder="—" />
      <RichTextEditor name="instructions" label="Instruksi" defaultValue={value?.instructions ?? ""} className="md:col-span-2" />
      <FileUpload name="attachmentAssetId" label="Lampiran / worksheet (opsional)" purpose="library" visibility="private" category="worksheet" defaultAsset={value?.attachmentAssetId ? { id: value.attachmentAssetId, url: `/api/files/${value.attachmentAssetId}`, displayName: "Lampiran saat ini" } : null} className="md:col-span-2" />
      <Input name="deadline" type="datetime-local" label="Deadline (WITA)" defaultValue={toDateTimeLocal(value?.deadline)} />
      <Input name="maxScore" type="number" label="Nilai maksimal" required defaultValue={value?.maxScore ?? 100} />
      <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-medium text-navy-900">Jenis pengumpulan</legend><div className="flex flex-wrap gap-4 text-sm">{[["text", "Teks"], ["file", "File"], ["image", "Gambar"], ["link", "Link"]].map(([v, l]) => <label key={v} className="flex items-center gap-2"><input type="checkbox" name="submissionTypes" value={v} defaultChecked={types.includes(v as "text")} className="accent-royal-600" />{l}</label>)}</div></fieldset>
      <Checkbox name="allowLate" label="Terima pengumpulan setelah deadline (ditandai terlambat)" defaultChecked={value?.allowLate ?? true} />
      <Select name="status" label="Status" defaultValue={value?.status ?? "draft"} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "closed", label: "Ditutup" }]} />
      <div className="md:col-span-2"><SubmitButton>Simpan tugas</SubmitButton></div>
    </ActionForm>
  );
}
