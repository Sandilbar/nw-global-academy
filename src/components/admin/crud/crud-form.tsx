"use client";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { FileUpload } from "@/components/ui/file-upload";
import type { ActionState } from "@/lib/action-state";
import type { CrudFormField } from "@/lib/crud/fields";
import { cn } from "@/lib/utils";

export function CrudForm({ action, fields, values, readOnly, redirectTo }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; fields: CrudFormField[]; values: Record<string, string | boolean>; readOnly?: boolean; redirectTo?: string }) {
  return (
    <ActionForm action={action} redirectTo={redirectTo} className="grid gap-5 md:grid-cols-2">
      <fieldset disabled={readOnly} className="contents">
        {fields.map((f) => {
          const v = values[f.name];
          const common = { name: f.name, label: f.label, hint: f.hint, required: f.required };
          const wide = f.full || ["richtext", "rows", "textarea"].includes(f.type);
          const cls = cn(wide && "md:col-span-2");
          switch (f.type) {
            case "richtext":
              return <RichTextEditor key={f.name} {...common} defaultValue={String(v ?? "")} className={cls} />;
            case "textarea":
            case "lines":
            case "rows":
              return <Textarea key={f.name} {...common} defaultValue={String(v ?? "")} rows={f.type === "textarea" && (f.max ?? 20000) > 600 ? 6 : 4} className={cn(cls, f.type !== "textarea" && "font-mono text-sm")} />;
            case "bool":
              return <Checkbox key={f.name} name={f.name} label={f.label} hint={f.hint} defaultChecked={!!v} className={cn("self-end", f.full && "md:col-span-2")} />;
            case "select":
              return <Select key={f.name} {...common} defaultValue={String(v ?? "")} options={f.options ?? []} placeholder={f.required ? "Pilih…" : "— Tidak ada —"} className={cls} />;
            case "image":
              return <FileUpload key={f.name} urlName={f.name} label={f.label} hint={f.hint ?? "Upload gambar (otomatis publik) atau tempel URL /media/…"} purpose="library" visibility="public" accept="image/jpeg,image/png,image/webp,image/gif" defaultUrl={String(v ?? "") || null} imagePreview className={cls} />;
            default:
              return <Input key={f.name} {...common} type={f.type === "number" ? "number" : f.type === "datetime" ? "datetime-local" : f.type === "date" ? "date" : f.type === "email" ? "email" : "text"} defaultValue={String(v ?? "")} maxLength={f.max} className={cls} />;
          }
        })}
      </fieldset>
      {!readOnly && <div className="md:col-span-2"><SubmitButton pendingText="Menyimpan…">Simpan</SubmitButton></div>}
    </ActionForm>
  );
}
