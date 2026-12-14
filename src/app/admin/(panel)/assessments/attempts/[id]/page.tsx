import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { assessmentAnswers, assessmentAttempts, assessmentOptions, assessmentQuestions, assessments, courses, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { getLearningScope, studentInScope, workInScope } from "@/components/admin/learning/server/scope";
import { gradeAttemptAction } from "../../actions";

export default async function AttemptReview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaff("grades.manage");
  const [r] = await db.select({ t: assessmentAttempts, a: assessments, c: courses, name: students.fullName }).from(assessmentAttempts).innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId)).innerJoin(courses, eq(courses.id, assessments.courseId)).innerJoin(students, eq(students.id, assessmentAttempts.studentId)).where(eq(assessmentAttempts.id, id)).limit(1);
  const scope = await getLearningScope(me);
  if (!r || !workInScope(scope, r.c, r.a.classId) || !(await studentInScope(scope, r.t.studentId))) notFound();
  const order = r.t.questionOrder;
  const [qs, ans] = await Promise.all([order.length ? db.select().from(assessmentQuestions).where(inArray(assessmentQuestions.id, order)) : [], db.select().from(assessmentAnswers).where(eq(assessmentAnswers.attemptId, id))]);
  const opts = qs.length ? await db.select().from(assessmentOptions).where(inArray(assessmentOptions.questionId, qs.map((q) => q.id))) : [];
  const byQ = new Map(ans.map((a) => [a.questionId, a]));
  const questions = order.map((q) => qs.find((x) => x.id === q)).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <>
      <PageHeader title={`${r.name} — ${r.a.title}`} breadcrumb={[{ label: "Quiz & Ujian", href: "/admin/assessments" }, { label: r.a.title, href: `/admin/assessments/${r.a.id}` }, { label: `Percobaan ${r.t.attemptNo}` }]} description={`${r.t.submittedAt ? `Dikumpulkan ${formatDateTime(r.t.submittedAt)}` : "Belum dikumpulkan"} · ${r.t.percent != null ? `${Math.round(r.t.percent)}% (${r.t.score}/${r.t.maxScore})` : "belum ada nilai"}`} />
      <ActionForm action={gradeAttemptAction.bind(null, id)} className="space-y-4">
        {questions.map((q, i) => {
          const a = byQ.get(q.id);
          const chosen = a?.optionId ? opts.find((o) => o.id === a.optionId)?.text : a?.textAnswer;
          return (
            <Card key={q.id} className="p-5">
              <p className="text-sm font-medium whitespace-pre-wrap text-navy-900">{i + 1}. {q.prompt} <span className="text-xs text-muted">({q.points} poin)</span></p>
              <p className="mt-2 text-sm">Jawaban: <span className="font-medium">{chosen ?? <em className="text-muted">kosong</em>}</span></p>
              {q.type === "short_answer" ? (
                <Input name={`p_${q.id}`} type="number" step="0.5" min={0} max={q.points} label="Poin" defaultValue={a?.pointsAwarded ?? ""} className="mt-3 max-w-40" />
              ) : (
                <p className="mt-2"><Badge tone={a?.isCorrect ? "success" : "danger"}>{a?.isCorrect ? "Benar" : "Salah"} · {a?.pointsAwarded ?? 0} poin</Badge></p>
              )}
            </Card>
          );
        })}
        <Card className="p-5"><Textarea name="feedback" label="Feedback untuk siswa" rows={3} defaultValue={r.t.feedback ?? ""} /></Card>
        {r.t.status !== "in_progress" && <SubmitButton>Simpan nilai</SubmitButton>}
      </ActionForm>
    </>
  );
}
