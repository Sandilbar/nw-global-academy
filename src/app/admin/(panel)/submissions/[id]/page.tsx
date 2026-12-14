import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { assignmentSubmissions, assignments, courses, mediaAssets, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, Card, PageHeader, Prose, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { getLearningScope, studentInScope, workInScope } from "@/components/admin/learning/server/scope";
import { reviewSubmissionAction } from "../../assignments/actions";

export default async function SubmissionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaff("submissions.review");
  const [r] = await db.select({ s: assignmentSubmissions, a: assignments, c: courses, name: students.fullName, code: students.studentCode, file: mediaAssets.displayName, mime: mediaAssets.mimeType }).from(assignmentSubmissions).innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId)).innerJoin(courses, eq(courses.id, assignments.courseId)).innerJoin(students, eq(students.id, assignmentSubmissions.studentId)).leftJoin(mediaAssets, eq(mediaAssets.id, assignmentSubmissions.fileAssetId)).where(eq(assignmentSubmissions.id, id)).limit(1);
  const scope = await getLearningScope(me);
  if (!r || !workInScope(scope, r.c, r.a.classId) || !(await studentInScope(scope, r.s.studentId))) notFound();
  const late = r.a.deadline && r.s.submittedAt > r.a.deadline;
  return (
    <>
      <PageHeader title={r.a.title} breadcrumb={[{ label: "Pengumpulan", href: "/admin/submissions" }, { label: r.name }]} description={<span className="flex flex-wrap items-center gap-2"><Link href={`/admin/students/${r.s.studentId}`} className="hover:underline">{r.name} ({r.code})</Link><StatusBadge status={r.s.status} />{late && <Badge tone="warning">Terlambat</Badge>}</span>} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <p className="text-sm text-muted">Dikumpulkan {formatDateTime(r.s.submittedAt)} · percobaan ke-{r.s.attempt}{r.a.deadline && ` · deadline ${formatDateTime(r.a.deadline)}`}</p>
          {r.s.textAnswer && <div className="mt-4 rounded-xl bg-paper p-4 text-sm whitespace-pre-wrap">{r.s.textAnswer}</div>}
          {r.s.linkUrl && <a href={r.s.linkUrl} target="_blank" rel="noopener noreferrer" className="mt-4 block text-sm break-all text-royal-600">{r.s.linkUrl}</a>}
          {r.s.fileAssetId && (
            <div className="mt-4">
              <a href={`/api/files/${r.s.fileAssetId}`} target="_blank" className="text-sm font-medium text-royal-600">📎 {r.file}</a>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.mime?.startsWith("image/") && <img src={`/api/files/${r.s.fileAssetId}`} alt="" className="mt-3 max-h-[60vh] rounded-xl border border-line" />}
            </div>
          )}
          <details className="mt-6 text-sm"><summary className="cursor-pointer font-medium text-navy-900">Instruksi tugas</summary><Prose html={r.a.instructions} className="mt-2" /></details>
        </Card>
        <Card className="h-fit p-6">
          <h2 className="font-semibold text-navy-900">Penilaian</h2>
          <ActionForm action={reviewSubmissionAction.bind(null, id)} className="mt-4 grid gap-4">
            <Input name="score" type="number" step="0.5" min={0} max={r.a.maxScore} label={`Nilai (maks. ${r.a.maxScore})`} defaultValue={r.s.score ?? ""} />
            <Textarea name="feedback" label="Feedback untuk siswa" rows={5} defaultValue={r.s.feedback ?? ""} />
            <Select name="status" label="Status" defaultValue={r.s.status === "submitted" ? "reviewed" : r.s.status} options={[{ value: "reviewed", label: "Sudah dinilai" }, { value: "revision_required", label: "Perlu revisi (siswa bisa kirim ulang)" }, { value: "completed", label: "Selesai" }]} />
            <SubmitButton>Simpan penilaian</SubmitButton>
          </ActionForm>
          {r.s.reviewedAt && <p className="mt-3 text-xs text-muted">Terakhir dinilai {formatDateTime(r.s.reviewedAt)}</p>}
        </Card>
      </div>
    </>
  );
}
