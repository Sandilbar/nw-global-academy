import Link from "next/link";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { classStudents, classes, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getStudentAccess, listAccessibleCourses, listVisibleLessonIds } from "@/lib/access";
import { sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, ProgressBar, Table, Td, Th } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { classesScopeSql, getLearningScope } from "@/components/admin/learning/server/scope";

export const metadata = { title: "Progres siswa" };

export default async function Progress({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("progress.view");
  const scope = await getLearningScope(me);
  const classList = await db.select({ id: classes.id, name: classes.name }).from(classes).where(and(classesScopeSql(scope), inArray(classes.status, ["active", "planned"]))).orderBy(asc(classes.name));
  const cls = sp(await searchParams, "class") ?? classList[0]?.id ?? "";
  const valid = classList.some((c) => c.id === cls);
  const roster = valid ? await db.select({ id: students.id, name: students.fullName, code: students.studentCode, lastLogin: sql<Date | null>`(select u.last_login_at from users u where u.id = ${students.userId})` }).from(classStudents).innerJoin(students, eq(students.id, classStudents.studentId)).where(eq(classStudents.classId, cls)).orderBy(asc(students.fullName)) : [];
  const stats = await Promise.all(
    roster.map(async (s) => {
      const access = await getStudentAccess(s.id);
      const cs = await listAccessibleCourses(access);
      const ids = (await Promise.all(cs.map((c) => listVisibleLessonIds(access, c.id)))).flat();
      const [r] = (await db.execute(sql`select
        (select count(*)::int from lesson_progress where student_id = ${s.id} and status = 'completed' ${ids.length ? sql`and lesson_id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})` : sql`and false`}) as done,
        (select count(*)::int from assignment_submissions where student_id = ${s.id}) as subs,
        (select round(avg(score / nullif(max_score,0) * 100))::int from grades where student_id = ${s.id}) as avg`)) as unknown as { done: number; subs: number; avg: number | null }[];
      return { ...s, total: ids.length, done: Number(r.done), subs: Number(r.subs), avg: r.avg };
    }),
  );
  return (
    <>
      <PageHeader title="Progres siswa" />
      <form className="mb-4 flex gap-2"><select name="class" defaultValue={cls} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm">{classList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className={buttonClass("secondary", "md", "h-10")}>Tampilkan</button></form>
      {stats.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Siswa</Th><Th>Materi selesai</Th><Th>Tugas dikumpulkan</Th><Th>Rata-rata nilai</Th><Th>Login terakhir</Th></tr></thead>
            <tbody>{stats.map((s) => <tr key={s.id}><Td><Link href={`/admin/students/${s.id}`} className="font-medium text-navy-900 hover:underline">{s.name}</Link><span className="block font-mono text-xs text-muted">{s.code}</span></Td><Td className="min-w-48"><ProgressBar value={s.total ? Math.round((s.done / s.total) * 100) : 0} label={`${s.done}/${s.total}`} /></Td><Td>{s.subs}</Td><Td>{s.avg ?? "–"}</Td><Td className="text-sm">{s.lastLogin ? formatDate(s.lastLogin) : "–"}</Td></tr>)}</tbody>
          </Table>
        </Card>
      ) : <EmptyState title={classList.length ? "Belum ada siswa di kelas ini" : "Belum ada kelas"} />}
    </>
  );
}
