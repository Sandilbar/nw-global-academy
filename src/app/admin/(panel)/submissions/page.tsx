import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignmentSubmissions, assignments, courses, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Pagination, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { getLearningScope, studentsScopeSql, workScopeSql } from "@/components/admin/learning/server/scope";

export const metadata = { title: "Pengumpulan tugas" };

export default async function Submissions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("submissions.review");
  const s = await searchParams;
  const status = sp(s, "status") ?? "";
  const asg = sp(s, "assignment") ?? "";
  const { page, perPage, offset } = getPage(s, 30);
  const scope = await getLearningScope(me);
  const where = and(workScopeSql(scope, assignments.classId), studentsScopeSql(scope, assignmentSubmissions.studentId), ["submitted", "reviewed", "revision_required", "completed"].includes(status) ? eq(assignmentSubmissions.status, status as "submitted") : undefined, /^[0-9a-f-]{36}$/i.test(asg) ? eq(assignmentSubmissions.assignmentId, asg) : undefined);
  const rows = await db.select({ s: assignmentSubmissions, title: assignments.title, deadline: assignments.deadline, maxScore: assignments.maxScore, name: students.fullName, code: students.studentCode }).from(assignmentSubmissions).innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId)).innerJoin(courses, eq(courses.id, assignments.courseId)).innerJoin(students, eq(students.id, assignmentSubmissions.studentId)).where(where).orderBy(desc(assignmentSubmissions.submittedAt)).limit(perPage + 1).offset(offset);
  const more = rows.length > perPage;
  return (
    <>
      <PageHeader title="Pengumpulan tugas" />
      <form className="mb-4 flex gap-2">
        {asg && <input type="hidden" name="assignment" value={asg} />}
        <select name="status" defaultValue={status} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm"><option value="">Semua status</option><option value="submitted">Perlu dinilai</option><option value="revision_required">Perlu revisi</option><option value="reviewed">Sudah dinilai</option><option value="completed">Selesai</option></select>
        <button className={buttonClass("secondary", "md", "h-10")}>Terapkan</button>
      </form>
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Siswa</Th><Th>Tugas</Th><Th>Dikumpulkan</Th><Th>Nilai</Th><Th>Status</Th></tr></thead>
            <tbody>{rows.slice(0, perPage).map((r) => <tr key={r.s.id} className="hover:bg-sky-50/40"><Td><Link href={`/admin/submissions/${r.s.id}`} className="font-medium text-navy-900 hover:underline">{r.name}</Link><span className="block font-mono text-xs text-muted">{r.code}</span></Td><Td className="text-sm">{r.title}</Td><Td className="text-sm">{formatDateTime(r.s.submittedAt)}{r.deadline && r.s.submittedAt > r.deadline && <Badge tone="warning" className="ml-1">Terlambat</Badge>}</Td><Td className="text-sm">{r.s.score != null ? `${r.s.score}/${r.maxScore}` : "–"}</Td><Td><StatusBadge status={r.s.status} /></Td></tr>)}</tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada pengumpulan" />}
      <div className="mt-4"><Pagination page={page} perPage={perPage} total={offset + rows.length + (more ? perPage : 0)} basePath="/admin/submissions" params={{ status, assignment: asg }} /></div>
    </>
  );
}
