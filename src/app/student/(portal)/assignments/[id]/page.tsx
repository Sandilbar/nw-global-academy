import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Download } from "lucide-react";
import { db } from "@/db";
import { assignmentSubmissions, mediaAssets } from "@/db/schema";
import { and } from "drizzle-orm";
import { requirePortalStudent, isUuid } from "../../../_lib/guard";
import { getAccessibleAssignment, getStudentAccess } from "@/lib/access";
import { assignmentState } from "../../../_lib/queries";
import { submitAssignmentAction } from "../../../_actions/learning";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Input, Textarea } from "@/components/ui/field";
import { FileUpload } from "@/components/ui/file-upload";
import { Badge, Card, PageHeader, Prose } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default async function AssignmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requirePortalStudent();
  const row = await getAccessibleAssignment(await getStudentAccess(me.student.id), id);
  if (!row) notFound();
  const a = row.assignment;
  const [sub] = await db.select().from(assignmentSubmissions).where(and(eq(assignmentSubmissions.assignmentId, id), eq(assignmentSubmissions.studentId, me.student.id))).limit(1);
  const [file] = sub?.fileAssetId ? await db.select({ id: mediaAssets.id, displayName: mediaAssets.displayName }).from(mediaAssets).where(eq(mediaAssets.id, sub.fileAssetId)).limit(1) : [];
  const st = assignmentState(a, sub ?? null);
  const types = a.submissionTypes;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={a.title} breadcrumb={[{ label: "Tugas", href: "/student/assignments" }, { label: row.course.title }]} />
      <Card className="mb-6 p-6">
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge tone="navy">{a.deadline ? `Deadline ${formatDateTime(a.deadline)}` : "Tanpa deadline"}</Badge>
          <Badge>Nilai maks. {a.maxScore}</Badge>
          {st.deadlinePassed && <Badge tone={a.allowLate ? "warning" : "danger"}>{a.allowLate ? "Lewat deadline (masih bisa dikumpulkan, ditandai terlambat)" : "Deadline sudah lewat"}</Badge>}
          {st.closed && <Badge>Tugas ditutup</Badge>}
        </div>
        <Prose html={a.instructions} className="mt-4" />
        {a.attachmentAssetId && <a href={`/api/files/${a.attachmentAssetId}?download=1`} className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-medium text-navy-800"><Download className="size-4" />Unduh lampiran / worksheet</a>}
      </Card>
      {sub && (
        <Card className="mb-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-navy-900">Pengumpulan kamu</h2>
            <Badge tone={sub.status === "revision_required" ? "warning" : sub.status === "submitted" ? "info" : "success"}>{{ submitted: "Menunggu penilaian", reviewed: "Sudah dinilai", revision_required: "Perlu revisi", completed: "Selesai" }[sub.status]}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">Dikumpulkan {formatDateTime(sub.submittedAt)} · percobaan ke-{sub.attempt}{st.late && " · terlambat"}</p>
          {sub.textAnswer && <p className="mt-4 rounded-xl bg-paper p-4 text-sm whitespace-pre-wrap">{sub.textAnswer}</p>}
          {sub.linkUrl && <a href={sub.linkUrl} target="_blank" rel="noopener noreferrer" className="mt-3 block text-sm break-all text-royal-600">{sub.linkUrl}</a>}
          {file && <a href={`/api/files/${file.id}`} target="_blank" className="mt-3 block text-sm text-royal-600">📎 {file.displayName}</a>}
          {(sub.score != null || sub.feedback) && (
            <div className="mt-5 rounded-xl border border-gold-300/60 bg-gold-100/40 p-4">
              {sub.score != null && <p className="font-display text-2xl font-bold text-navy-900">{sub.score}<span className="text-base text-muted">/{a.maxScore}</span></p>}
              {sub.feedback && <p className="mt-2 text-sm whitespace-pre-wrap text-navy-800">{sub.feedback}</p>}
            </div>
          )}
        </Card>
      )}
      {st.canSubmit ? (
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-navy-900">{sub ? "Kumpulkan ulang" : "Kumpulkan tugas"}</h2>
          <ActionForm action={submitAssignmentAction} className="mt-5 grid gap-5">
            <input type="hidden" name="assignmentId" value={a.id} />
            {types.includes("text") && <Textarea name="textAnswer" label="Jawaban" rows={8} defaultValue={sub?.textAnswer ?? ""} />}
            {types.includes("link") && <Input name="linkUrl" type="url" label="Tautan (Google Docs, video, dll.)" placeholder="https://" defaultValue={sub?.linkUrl ?? ""} />}
            {(types.includes("file") || types.includes("image")) && (
              <FileUpload name="fileAssetId" label={types.includes("file") ? "Upload file (PDF, DOCX, gambar)" : "Upload gambar"} purpose="submission" visibility="private" accept={types.includes("file") ? ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" : "image/*"} defaultAsset={file ? { id: file.id, url: `/api/files/${file.id}`, displayName: file.displayName } : null} />
            )}
            <SubmitButton pendingText="Mengirim…">{sub ? "Kirim ulang" : "Kumpulkan"}</SubmitButton>
          </ActionForm>
        </Card>
      ) : !sub ? (
        <Card className="p-6 text-sm text-muted">Tugas ini tidak lagi menerima pengumpulan.</Card>
      ) : null}
    </div>
  );
}
