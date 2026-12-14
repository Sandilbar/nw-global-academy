import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { grades } from "@/db/schema";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess, listAccessibleCourses } from "@/lib/access";
import { getActivity, getCourseProgress, getStudentAssessments, getStudentAssignments } from "../../_lib/queries";
import { Card, EmptyState, PageHeader, ProgressBar, StatCard, Table, Td, Th } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Progres & Nilai" };
const ACT: Record<string, string> = { login: "Login", lesson_viewed: "Membuka materi", lesson_completed: "Menyelesaikan materi", assignment_submitted: "Mengumpulkan tugas", assessment_submitted: "Mengumpulkan quiz", profile_updated: "Memperbarui profil" };

export default async function Progress() {
  const me = await requirePortalStudent();
  const access = await getStudentAccess(me.student.id);
  const courseList = await listAccessibleCourses(access);
  const [prog, asg, asm, g, act] = await Promise.all([
    getCourseProgress(access, courseList.map((c) => c.id)),
    getStudentAssignments(access),
    getStudentAssessments(access),
    db.select().from(grades).where(eq(grades.studentId, me.student.id)).orderBy(desc(grades.createdAt)),
    getActivity(me.student.id, { limit: 15 }),
  ]);
  const doneLessons = [...prog.values()].reduce((s, p) => s + p.completed, 0);
  const totalLessons = [...prog.values()].reduce((s, p) => s + p.total, 0);
  const avg = g.length ? Math.round(g.reduce((s, x) => s + (x.maxScore ? (x.score / x.maxScore) * 100 : 0), 0) / g.length) : null;
  return (
    <>
      <PageHeader title="Progres & Nilai" />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Materi selesai" value={`${doneLessons}/${totalLessons}`} />
        <StatCard label="Tugas dikumpulkan" value={`${asg.filter((a) => a.state !== "not_started").length}/${asg.length}`} />
        <StatCard label="Quiz dikerjakan" value={`${asm.filter((a) => a.used > 0).length}/${asm.length}`} />
        <StatCard label="Rata-rata nilai" value={avg != null ? `${avg}` : "–"} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-navy-900">Progres per kursus</h2>
          {courseList.length ? <ul className="mt-4 space-y-4">{courseList.map((c) => <li key={c.id}><p className="mb-1 text-sm font-medium text-navy-900">{c.title}</p><ProgressBar value={prog.get(c.id)?.percent ?? 0} label={`${prog.get(c.id)?.completed ?? 0}/${prog.get(c.id)?.total ?? 0}`} /></li>)}</ul> : <p className="mt-4 text-sm text-muted">Belum ada kursus.</p>}
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-navy-900">Aktivitas terakhir</h2>
          {act.rows.length ? <ul className="mt-4 space-y-3 text-sm">{act.rows.map((a) => <li key={a.id} className="flex justify-between gap-3"><span><span className="font-medium text-navy-900">{ACT[a.type] ?? a.type}</span>{a.description && <span className="text-muted"> · {a.description}</span>}</span><span className="shrink-0 text-xs text-muted">{formatDateTime(a.createdAt)}</span></li>)}</ul> : <p className="mt-4 text-sm text-muted">Belum ada aktivitas.</p>}
        </Card>
      </div>
      <Card className="mt-6 overflow-hidden">
        <div className="p-6 pb-2"><h2 className="font-display text-lg font-bold text-navy-900">Riwayat nilai</h2></div>
        {g.length ? (
          <Table>
            <thead><tr><Th>Penilaian</Th><Th>Jenis</Th><Th>Nilai</Th><Th>Tanggal</Th><Th>Catatan</Th></tr></thead>
            <tbody>{g.map((x) => <tr key={x.id}><Td className="font-medium text-navy-900">{x.title}</Td><Td>{{ assignment: "Tugas", assessment: "Quiz/Ujian", manual: "Nilai tutor" }[x.sourceType]}</Td><Td>{x.score}/{x.maxScore}</Td><Td>{formatDate(x.createdAt)}</Td><Td className="max-w-xs text-muted">{x.feedback}</Td></tr>)}</tbody>
          </Table>
        ) : <EmptyState className="m-6" title="Belum ada nilai" />}
      </Card>
    </>
  );
}
