import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { classes, courses, learningResources, lessonClassAccess, lessons, mediaAssets, modules } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { FileUpload } from "@/components/ui/file-upload";
import { ConfirmAction } from "@/components/ui/confirm";
import { ActionButton } from "@/components/admin/learning/action-button";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { RESOURCE_TYPES, RESOURCE_TYPE_LABEL } from "@/components/admin/learning/labels";
import { toDateTimeLocal } from "@/lib/utils";
import { deleteResourceAction, moveResourceAction, saveLessonAction, saveResourceAction } from "../actions";

export default async function LessonEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireStaff("learning.manage");
  const [row] = await db.select({ l: lessons, courseTitle: courses.title, programId: courses.programId, moduleTitle: modules.title }).from(lessons).innerJoin(courses, eq(courses.id, lessons.courseId)).innerJoin(modules, eq(modules.id, lessons.moduleId)).where(eq(lessons.id, id)).limit(1);
  if (!row) notFound();
  const l = row.l;
  const [res, cls, access] = await Promise.all([
    db.select({ r: learningResources, file: mediaAssets.displayName }).from(learningResources).leftJoin(mediaAssets, eq(mediaAssets.id, learningResources.assetId)).where(eq(learningResources.lessonId, id)).orderBy(asc(learningResources.sortOrder), asc(learningResources.createdAt)),
    db.select({ id: classes.id, name: classes.name }).from(classes).where(eq(classes.programId, row.programId)).orderBy(asc(classes.name)),
    db.select({ c: lessonClassAccess.classId }).from(lessonClassAccess).where(eq(lessonClassAccess.lessonId, id)),
  ]);
  const allowed = new Set(access.map((a) => a.c));
  const resForm = (r?: (typeof res)[number]) => (
    <div className="grid gap-4">
      <Select name="type" label="Jenis" required defaultValue={r?.r.type ?? "pdf"} options={RESOURCE_TYPES.map((t) => ({ value: t, label: RESOURCE_TYPE_LABEL[t] }))} />
      <Input name="title" label="Judul" required defaultValue={r?.r.title ?? ""} />
      <Textarea name="description" label="Keterangan" rows={2} defaultValue={r?.r.description ?? ""} />
      <FileUpload name="assetId" label="File (privat — hanya siswa berhak yang bisa membuka)" purpose="library" visibility="private" defaultAsset={r?.r.assetId ? { id: r.r.assetId, url: `/api/files/${r.r.assetId}`, displayName: r.file ?? "File" } : null} />
      <Input name="url" label="…atau URL (YouTube, Google Drive, link)" placeholder="https://" defaultValue={r?.r.url ?? ""} />
      <Checkbox name="allowDownload" label="Izinkan siswa mengunduh file" defaultChecked={r?.r.allowDownload ?? false} />
    </div>
  );
  return (
    <>
      <PageHeader title={l.title} breadcrumb={[{ label: "Kursus", href: "/admin/courses" }, { label: row.courseTitle, href: `/admin/courses/${l.courseId}` }, { label: row.moduleTitle }]} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-6">
          <ActionForm action={saveLessonAction.bind(null, id)} className="grid gap-4 md:grid-cols-2">
            <Input name="title" label="Judul materi" required defaultValue={l.title} className="md:col-span-2" />
            <Textarea name="description" label="Deskripsi singkat" rows={2} defaultValue={l.description ?? ""} className="md:col-span-2" />
            <Textarea name="objectives" label="Tujuan pembelajaran" hint="Satu per baris." rows={3} defaultValue={l.objectives.join("\n")} className="md:col-span-2" />
            <RichTextEditor name="content" label="Isi materi" defaultValue={l.content ?? ""} className="md:col-span-2" />
            <Input name="durationMinutes" type="number" label="Estimasi durasi (menit)" defaultValue={l.durationMinutes ?? ""} />
            <Select name="status" label="Status" defaultValue={l.status} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "scheduled", label: "Terjadwal" }, { value: "archived", label: "Diarsipkan" }]} />
            <Input name="publishAt" type="datetime-local" label="Waktu publikasi (jika terjadwal)" defaultValue={toDateTimeLocal(l.publishAt)} />
            <Select name="accessMode" label="Akses" defaultValue={l.accessMode} options={[{ value: "course", label: "Semua siswa kursus" }, { value: "classes", label: "Hanya kelas tertentu" }]} />
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-sm font-medium text-navy-900">Kelas yang boleh mengakses (jika &quot;Hanya kelas tertentu&quot;)</legend>
              <div className="flex flex-wrap gap-2">{cls.map((c) => <label key={c.id} className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm has-[:checked]:border-royal-600 has-[:checked]:bg-sky-50"><input type="checkbox" name="classIds" value={c.id} defaultChecked={allowed.has(c.id)} className="accent-royal-600" />{c.name}</label>)}{!cls.length && <span className="text-sm text-muted">Belum ada kelas untuk program ini.</span>}</div>
            </fieldset>
            <div className="md:col-span-2"><SubmitButton>Simpan materi</SubmitButton></div>
          </ActionForm>
        </Card>
        <Card className="h-fit p-5">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-navy-900">Resource ({res.length})</h2><DialogForm action={saveResourceAction.bind(null, id, null)} title="Tambah resource" triggerLabel="Tambah" triggerIcon={<Plus className="size-4" />} triggerVariant="secondary" size="lg">{resForm()}</DialogForm></div>
          <ul className="mt-4 space-y-2">
            {res.map((r, i) => (
              <li key={r.r.id} className="flex items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-navy-900">{r.r.title}</p><p className="flex flex-wrap items-center gap-1 text-xs text-muted"><Badge>{RESOURCE_TYPE_LABEL[r.r.type]}</Badge>{r.file ?? r.r.url}{r.r.allowDownload && <Badge tone="info">unduh</Badge>}</p></div>
                {r.r.assetId && <Link href={`/api/files/${r.r.assetId}`} target="_blank" className="p-1 text-muted hover:text-navy-900" aria-label="Buka"><ExternalLink className="size-4" /></Link>}
                {i > 0 && <ActionButton action={moveResourceAction.bind(null, id, r.r.id, "up")} variant="icon" label="Naikkan"><ArrowUp className="size-4" /></ActionButton>}
                {i < res.length - 1 && <ActionButton action={moveResourceAction.bind(null, id, r.r.id, "down")} variant="icon" label="Turunkan"><ArrowDown className="size-4" /></ActionButton>}
                <DialogForm action={saveResourceAction.bind(null, id, r.r.id)} title="Edit resource" triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost" size="lg">{resForm(r)}</DialogForm>
                <ConfirmAction action={deleteResourceAction.bind(null, id, r.r.id)} label={<Trash2 className="size-4" />} title="Hapus resource?" description="File tetap ada di Media Library." variant="ghost" size="sm" />
              </li>
            ))}
            {!res.length && <li className="text-sm text-muted">Belum ada resource. Tambahkan PDF, video, audio, worksheet, atau link.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
