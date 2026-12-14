import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { assessmentAttempts, assessmentOptions, assessmentQuestions, assessments, courses, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { Input, Select, Textarea } from "@/components/ui/field";
import { ConfirmAction } from "@/components/ui/confirm";
import { Badge, Card, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { formatDateTime } from "@/lib/utils";
import { studentsScopeSql, workInScope } from "@/components/admin/learning/server/scope";
import { workOptions } from "../../assignments/options";
import { deleteAssessmentAction, deleteQuestionAction, saveAssessmentAction, saveQuestionAction } from "../actions";
import { AssessmentForm } from "../assessment-form";

const QT = [{ value: "multiple_choice", label: "Pilihan ganda" }, { value: "true_false", label: "Benar / Salah" }, { value: "fill_blank", label: "Isian singkat (otomatis)" }, { value: "short_answer", label: "Esai singkat (dinilai manual)" }];

export default async function AssessmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaff("assessments.manage");
  const o = await workOptions(me);
  const [r] = await db.select({ a: assessments, c: courses }).from(assessments).innerJoin(courses, eq(courses.id, assessments.courseId)).where(eq(assessments.id, id)).limit(1);
  if (!r || !workInScope(o.scope, r.c, r.a.classId)) notFound();
  const qs = await db.select().from(assessmentQuestions).where(eq(assessmentQuestions.assessmentId, id)).orderBy(asc(assessmentQuestions.sortOrder), asc(assessmentQuestions.createdAt));
  const [opts, attempts] = await Promise.all([
    qs.length ? db.select().from(assessmentOptions).where(inArray(assessmentOptions.questionId, qs.map((q) => q.id))).orderBy(asc(assessmentOptions.sortOrder)) : [],
    db.select({ t: assessmentAttempts, name: students.fullName }).from(assessmentAttempts).innerJoin(students, eq(students.id, assessmentAttempts.studentId)).where(and(eq(assessmentAttempts.assessmentId, id), studentsScopeSql(o.scope, assessmentAttempts.studentId))).orderBy(desc(assessmentAttempts.startedAt)).limit(100),
  ]);
  const qForm = (q?: (typeof qs)[number]) => {
    const qo = q ? opts.filter((x) => x.questionId === q.id) : [];
    return (
      <div className="grid gap-4">
        <Select name="type" label="Jenis soal" options={QT} defaultValue={q?.type ?? "multiple_choice"} required />
        <Textarea name="prompt" label="Pertanyaan" rows={3} required defaultValue={q?.prompt ?? ""} />
        <Input name="points" type="number" step="0.5" label="Poin" defaultValue={q?.points ?? 1} />
        <Textarea name="options" label="Pilihan jawaban (pilihan ganda)" hint="Satu per baris. Beri tanda * di depan jawaban benar." rows={4} className="font-mono text-sm" defaultValue={q?.type === "multiple_choice" ? qo.map((x) => `${x.isCorrect ? "*" : ""}${x.text}`).join("\n") : ""} />
        <Textarea name="accepted" label="Kunci jawaban (benar/salah atau isian)" hint="Benar/Salah: tulis true atau false. Isian: satu jawaban yang diterima per baris (tidak peka huruf besar)." rows={2} className="font-mono text-sm" defaultValue={q?.type === "true_false" ? String(qo.find((x) => x.isCorrect)?.text.toLowerCase() ?? "") : q?.acceptedAnswers.join("\n") ?? ""} />
        <Textarea name="explanation" label="Pembahasan (opsional)" rows={2} defaultValue={q?.explanation ?? ""} />
      </div>
    );
  };
  return (
    <>
      <PageHeader title={r.a.title} breadcrumb={[{ label: "Quiz & Ujian", href: "/admin/assessments" }, { label: r.c.title }]} description={<StatusBadge status={r.a.status} />} actions={<ConfirmAction action={deleteAssessmentAction.bind(null, id)} label={<><Trash2 className="size-4" />Hapus</>} title="Hapus quiz?" variant="danger" size="sm" redirectTo="/admin/assessments" />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <Card className="h-fit p-6"><AssessmentForm action={saveAssessmentAction.bind(null, id)} courses={o.courses} classes={o.classes} value={r.a} /></Card>
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold text-navy-900">Soal ({qs.length}) · total {qs.reduce((s, q) => s + q.points, 0)} poin</h2><DialogForm action={saveQuestionAction.bind(null, id, null)} title="Tambah soal" triggerLabel="Tambah soal" triggerIcon={<Plus className="size-4" />} triggerVariant="secondary" size="lg">{qForm()}</DialogForm></div>
            <ol className="mt-4 space-y-3">
              {qs.map((q, i) => (
                <li key={q.id} className="rounded-xl border border-line p-4">
                  <div className="flex items-start gap-3">
                    <span className="font-display font-bold text-gold-600">{i + 1}.</span>
                    <div className="min-w-0 flex-1"><p className="text-sm whitespace-pre-wrap text-navy-900">{q.prompt}</p><p className="mt-1 flex flex-wrap gap-1 text-xs"><Badge>{QT.find((t) => t.value === q.type)?.label}</Badge><Badge tone="navy">{q.points} poin</Badge></p>
                      {q.type === "multiple_choice" && <ul className="mt-2 text-sm">{opts.filter((x) => x.questionId === q.id).map((x) => <li key={x.id} className={x.isCorrect ? "font-semibold text-success-600" : "text-muted"}>{x.isCorrect ? "✓ " : "○ "}{x.text}</li>)}</ul>}
                      {q.type === "true_false" && <p className="mt-2 text-sm text-success-600">Kunci: {opts.find((x) => x.questionId === q.id && x.isCorrect)?.text}</p>}
                      {q.type === "fill_blank" && <p className="mt-2 text-sm text-success-600">Diterima: {q.acceptedAnswers.join(" / ")}</p>}
                    </div>
                    <DialogForm action={saveQuestionAction.bind(null, id, q.id)} title="Edit soal" triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost" size="lg">{qForm(q)}</DialogForm>
                    <ConfirmAction action={deleteQuestionAction.bind(null, id, q.id)} label={<Trash2 className="size-4" />} title="Hapus soal?" variant="ghost" size="sm" />
                  </div>
                </li>
              ))}
              {!qs.length && <li className="text-sm text-muted">Belum ada soal.</li>}
            </ol>
          </Card>
          <Card className="overflow-hidden">
            <h2 className="p-5 pb-3 font-semibold text-navy-900">Hasil siswa</h2>
            <Table>
              <thead><tr><Th>Siswa</Th><Th>#</Th><Th>Waktu</Th><Th>Nilai</Th><Th>Status</Th></tr></thead>
              <tbody>{attempts.map(({ t, name }) => <tr key={t.id}><Td><Link href={`/admin/assessments/attempts/${t.id}`} className="font-medium text-navy-900 hover:underline">{name}</Link></Td><Td>{t.attemptNo}</Td><Td className="text-xs">{formatDateTime(t.submittedAt ?? t.startedAt)}</Td><Td>{t.percent != null ? `${Math.round(t.percent)}%` : "–"}</Td><Td>{t.status === "submitted" ? <Badge tone="warning">Perlu dinilai</Badge> : t.status === "in_progress" ? <Badge tone="info">Mengerjakan</Badge> : <Badge tone={t.passed ? "success" : "danger"}>{t.passed ? "Lulus" : "Belum lulus"}</Badge>}</Td></tr>)}{!attempts.length && <tr><Td colSpan={5} className="text-sm text-muted">Belum ada yang mengerjakan.</Td></tr>}</tbody>
            </Table>
          </Card>
        </div>
      </div>
    </>
  );
}
