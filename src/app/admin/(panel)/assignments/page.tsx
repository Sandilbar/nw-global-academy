import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { assignments, classes, courses } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { getLearningScope, workScopeSql } from "@/components/admin/learning/server/scope";

export const metadata = { title: "Tugas" };

export default async function Assignments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("assignments.manage");
  const course = sp(await searchParams, "course");
  const scope = await getLearningScope(me);
  const rows = await db
    .select({ a: assignments, course: courses.title, className: classes.name, subs: sql<number>`(select count(*)::int from assignment_submissions s where s.assignment_id = ${assignments.id})`, pending: sql<number>`(select count(*)::int from assignment_submissions s where s.assignment_id = ${assignments.id} and s.status = 'submitted')` })
    .from(assignments).innerJoin(courses, eq(courses.id, assignments.courseId)).leftJoin(classes, eq(classes.id, assignments.classId))
    .where(and(workScopeSql(scope, assignments.classId), course && /^[0-9a-f-]{36}$/i.test(course) ? eq(assignments.courseId, course) : undefined))
    .orderBy(desc(assignments.createdAt)).limit(200);
  return (
    <>
      <PageHeader title="Tugas" actions={<Link href="/admin/assignments/new" className={buttonClass("primary")}><Plus className="size-4" />Buat tugas</Link>} />
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Tugas</Th><Th>Kursus · Kelas</Th><Th>Deadline</Th><Th>Pengumpulan</Th><Th>Status</Th></tr></thead>
            <tbody>{rows.map(({ a, course, className, subs, pending }) => <tr key={a.id} className="hover:bg-sky-50/40"><Td><Link href={`/admin/assignments/${a.id}`} className="font-medium text-navy-900 hover:underline">{a.title}</Link></Td><Td className="text-sm">{course}<span className="block text-xs text-muted">{className ?? "Semua kelas"}</span></Td><Td className="text-sm">{a.deadline ? formatDateTime(a.deadline) : "–"}</Td><Td className="text-sm"><Link href={`/admin/submissions?assignment=${a.id}`} className="hover:underline">{subs} masuk{pending ? ` · ${pending} perlu dinilai` : ""}</Link></Td><Td><StatusBadge status={a.status} /></Td></tr>)}</tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada tugas" />}
    </>
  );
}
