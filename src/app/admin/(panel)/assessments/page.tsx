import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { assessments, classes, courses } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { getLearningScope, workScopeSql } from "@/components/admin/learning/server/scope";

export const metadata = { title: "Quiz & Ujian" };

export default async function Assessments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("assessments.manage");
  const course = sp(await searchParams, "course");
  const scope = await getLearningScope(me);
  const rows = await db
    .select({ a: assessments, course: courses.title, className: classes.name, q: sql<number>`(select count(*)::int from assessment_questions q where q.assessment_id = ${assessments.id})`, att: sql<number>`(select count(*)::int from assessment_attempts t where t.assessment_id = ${assessments.id} and t.status <> 'in_progress')`, manual: sql<number>`(select count(*)::int from assessment_attempts t where t.assessment_id = ${assessments.id} and t.status = 'submitted')` })
    .from(assessments).innerJoin(courses, eq(courses.id, assessments.courseId)).leftJoin(classes, eq(classes.id, assessments.classId))
    .where(and(workScopeSql(scope, assessments.classId), course && /^[0-9a-f-]{36}$/i.test(course) ? eq(assessments.courseId, course) : undefined))
    .orderBy(desc(assessments.createdAt)).limit(200);
  return (
    <>
      <PageHeader title="Quiz & Ujian" description="Quiz, placement test, dan ujian level dengan penilaian otomatis (pilihan ganda, benar/salah, isian) dan manual (esai singkat)." actions={<Link href="/admin/assessments/new" className={buttonClass("primary")}><Plus className="size-4" />Buat quiz</Link>} />
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Judul</Th><Th>Kursus · Kelas</Th><Th>Soal</Th><Th>Dikerjakan</Th><Th>Status</Th></tr></thead>
            <tbody>{rows.map(({ a, course, className, q, att, manual }) => <tr key={a.id} className="hover:bg-sky-50/40"><Td><Link href={`/admin/assessments/${a.id}`} className="font-medium text-navy-900 hover:underline">{a.title}</Link></Td><Td className="text-sm">{course}<span className="block text-xs text-muted">{className ?? "Semua kelas"}</span></Td><Td>{q}</Td><Td className="text-sm">{att}{manual ? <span className="ml-1 text-warning-600">· {manual} perlu dinilai</span> : null}</Td><Td><StatusBadge status={a.status} /></Td></tr>)}</tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada quiz" />}
    </>
  );
}
