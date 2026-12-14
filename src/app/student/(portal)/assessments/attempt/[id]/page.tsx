import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { CheckCircle2, XCircle } from "lucide-react";
import { db } from "@/db";
import { assessmentAnswers, assessmentAttempts, assessmentOptions, assessmentQuestions } from "@/db/schema";
import { requirePortalStudent, isUuid } from "../../../../_lib/guard";
import { getAccessibleAssessment, getStudentAccess } from "@/lib/access";
import { finalizeAttempt, isPastDeadline } from "../../../../_lib/assessment";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { QuizForm } from "./quiz-form";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requirePortalStudent();
  const load = () => db.select().from(assessmentAttempts).where(and(eq(assessmentAttempts.id, id), eq(assessmentAttempts.studentId, me.student.id))).limit(1).then((r) => r[0]);
  let at = await load();
  if (!at) notFound();
  const row = await getAccessibleAssessment(await getStudentAccess(me.student.id), at.assessmentId);
  if (!row) notFound();
  if (at.status === "in_progress" && isPastDeadline(at)) {
    await finalizeAttempt(at.id, me.student.id);
    at = (await load())!;
  }
  const a = row.assessment;
  const order = at.questionOrder;
  const [qs, opts, ans] = await Promise.all([
    order.length ? db.select().from(assessmentQuestions).where(and(eq(assessmentQuestions.assessmentId, a.id), inArray(assessmentQuestions.id, order))) : [],
    order.length ? db.select().from(assessmentOptions).where(inArray(assessmentOptions.questionId, order)).orderBy(asc(assessmentOptions.sortOrder)) : [],
    db.select().from(assessmentAnswers).where(eq(assessmentAnswers.attemptId, at.id)),
  ]);
  const byId = new Map(qs.map((q) => [q.id, q]));
  const questions = order.map((qid) => byId.get(qid)).filter((q): q is NonNullable<typeof q> => !!q);
  const ansBy = new Map(ans.map((x) => [x.questionId, x]));
  const crumbs = [{ label: "Quiz & Ujian", href: "/student/assessments" }, { label: a.title, href: `/student/assessments/${a.id}` }];

  if (at.status === "in_progress") {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title={a.title} breadcrumb={crumbs} description={`Percobaan ke-${at.attemptNo}`} />
        <QuizForm
          attemptId={at.id}
          deadline={at.deadlineAt?.toISOString() ?? null}
          questions={questions.map((q) => ({
            id: q.id,
            type: q.type,
            prompt: q.prompt,
            points: q.points,
            // NEVER send isCorrect / acceptedAnswers to the client while the attempt is open
            options: opts.filter((o) => o.questionId === q.id).map((o) => ({ id: o.id, text: o.text })),
            answer: ansBy.has(q.id) ? { optionId: ansBy.get(q.id)!.optionId, text: ansBy.get(q.id)!.textAnswer } : null,
          }))}
        />
      </div>
    );
  }

  const reveal = a.showCorrectAnswers && at.status === "graded";
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Hasil: ${a.title}`} breadcrumb={crumbs} />
      <Card className="mb-6 p-6 text-center">
        {at.status === "graded" ? (
          <>
            <p className="font-display text-5xl font-extrabold text-navy-900">{Math.round(at.percent ?? 0)}%</p>
            <p className="mt-1 text-muted">{at.score ?? 0} / {at.maxScore ?? 0} poin</p>
            <Badge tone={at.passed ? "success" : "danger"} className="mt-3">{at.passed ? "Lulus" : `Belum lulus (minimal ${a.passingScore}%)`}</Badge>
          </>
        ) : (
          <>
            <p className="font-display text-2xl font-bold text-navy-900">Jawaban terkirim</p>
            <p className="mt-1 text-muted">Beberapa soal dinilai manual oleh tutor. Nilai akan muncul setelah dinilai.</p>
          </>
        )}
        {at.feedback && <p className="mt-4 rounded-xl bg-paper p-4 text-left text-sm whitespace-pre-wrap">{at.feedback}</p>}
        <Link href={`/student/assessments/${a.id}`} className="mt-5 inline-block text-sm font-semibold text-royal-600">← Kembali</Link>
      </Card>
      {reveal && (
        <ol className="space-y-4">
          {questions.map((q, i) => {
            const an = ansBy.get(q.id);
            const qo = opts.filter((o) => o.questionId === q.id);
            return (
              <li key={q.id} className="rounded-2xl border border-line bg-white p-5">
                <p className="flex gap-2 font-medium text-navy-900">{an?.isCorrect ? <CheckCircle2 className="size-5 shrink-0 text-success-600" /> : <XCircle className="size-5 shrink-0 text-danger-600" />}{i + 1}. {q.prompt}</p>
                <p className="mt-2 pl-7 text-sm">Jawabanmu: <span className="font-medium">{an?.optionId ? qo.find((o) => o.id === an.optionId)?.text : an?.textAnswer ?? "—"}</span></p>
                {!an?.isCorrect && <p className="pl-7 text-sm text-success-600">Jawaban benar: {qo.length ? qo.filter((o) => o.isCorrect).map((o) => o.text).join(", ") : q.acceptedAnswers.join(" / ")}</p>}
                {q.explanation && <p className="mt-2 pl-7 text-sm text-muted">{q.explanation}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
