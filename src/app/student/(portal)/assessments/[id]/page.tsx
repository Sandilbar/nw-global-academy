import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortalStudent, isUuid } from "../../../_lib/guard";
import { getAccessibleAssessment, getStudentAccess } from "@/lib/access";
import { getAttempts, getQuestionCounts, summarizeAssessment } from "../../../_lib/queries";
import { finalizeAttempt, isPastDeadline } from "../../../_lib/assessment";
import { startAttemptAction } from "../../../_actions/assessment";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, Card, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default async function AssessmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requirePortalStudent();
  const row = await getAccessibleAssessment(await getStudentAccess(me.student.id), id);
  if (!row) notFound();
  const a = row.assessment;
  let attempts = await getAttempts(me.student.id, [id]);
  // close expired attempts lazily
  const expired = attempts.filter((x) => x.status === "in_progress" && isPastDeadline(x));
  if (expired.length) {
    for (const x of expired) await finalizeAttempt(x.id, me.student.id);
    attempts = await getAttempts(me.student.id, [id]);
  }
  const qn = (await getQuestionCounts([id])).get(id) ?? 0;
  const s = summarizeAssessment(a, attempts, qn);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={a.title} breadcrumb={[{ label: "Quiz & Ujian", href: "/student/assessments" }, { label: row.course.title }]} />
      <Card className="p-6">
        {a.description && <p className="text-muted">{a.description}</p>}
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-muted">Jumlah soal</dt><dd className="font-semibold text-navy-900">{qn}</dd></div>
          <div><dt className="text-muted">Waktu</dt><dd className="font-semibold text-navy-900">{a.timeLimitMinutes ? `${a.timeLimitMinutes} menit` : "Tanpa batas"}</dd></div>
          <div><dt className="text-muted">Nilai lulus</dt><dd className="font-semibold text-navy-900">{a.passingScore}%</dd></div>
          <div><dt className="text-muted">Kesempatan</dt><dd className="font-semibold text-navy-900">{a.maxAttempts ? `${s.used}/${a.maxAttempts}` : "Tidak terbatas"}</dd></div>
        </dl>
        {(a.availableFrom || a.availableUntil) && <p className="mt-4 text-sm text-muted">Dibuka {a.availableFrom ? formatDateTime(a.availableFrom) : "sekarang"} — {a.availableUntil ? formatDateTime(a.availableUntil) : "tanpa batas"}</p>}
        <div className="mt-6">
          {s.inProgress ? (
            <Link href={`/student/assessments/attempt/${s.inProgress.id}`} className="inline-flex h-11 items-center rounded-full bg-gold-500 px-6 font-semibold text-navy-950">Lanjutkan mengerjakan</Link>
          ) : s.canStart ? (
            <ActionForm action={startAttemptAction}>
              <input type="hidden" name="assessmentId" value={a.id} />
              <SubmitButton variant="accent" pendingText="Menyiapkan…">{s.used ? "Kerjakan lagi" : "Mulai mengerjakan"}</SubmitButton>
              {a.timeLimitMinutes && <p className="mt-2 text-xs text-muted">Timer berjalan sejak kamu menekan tombol mulai.</p>}
            </ActionForm>
          ) : (
            <p className="text-sm font-medium text-muted">{s.window === "upcoming" ? "Quiz belum dibuka." : s.window !== "open" ? "Quiz sudah ditutup." : qn === 0 ? "Soal belum tersedia." : "Kesempatan mengerjakan sudah habis."}</p>
          )}
        </div>
      </Card>
      {attempts.length > 0 && (
        <Card className="mt-6 overflow-hidden">
          <Table>
            <thead><tr><Th>#</Th><Th>Mulai</Th><Th>Status</Th><Th>Nilai</Th><Th /></tr></thead>
            <tbody>
              {attempts.map((x) => (
                <tr key={x.id}>
                  <Td>{x.attemptNo}</Td>
                  <Td>{formatDateTime(x.startedAt)}</Td>
                  <Td>{x.status === "graded" ? <Badge tone={x.passed ? "success" : "danger"}>{x.passed ? "Lulus" : "Belum lulus"}</Badge> : x.status === "submitted" ? <Badge tone="info">Menunggu penilaian</Badge> : <Badge tone="warning">Dikerjakan</Badge>}</Td>
                  <Td>{x.percent != null ? `${Math.round(x.percent)}%` : "–"}</Td>
                  <Td><Link className="text-sm font-medium text-royal-600" href={`/student/assessments/attempt/${x.id}`}>{x.status === "in_progress" ? "Lanjutkan" : "Lihat"}</Link></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
