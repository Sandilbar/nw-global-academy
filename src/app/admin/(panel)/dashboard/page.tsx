import Link from "next/link";
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { BookOpen, ClipboardList, GraduationCap, Inbox, KeyRound, School, Users } from "lucide-react";
import { db } from "@/db";
import { accessTokens, activityLogs, assignmentSubmissions, assignments, classes, contactMessages, schedules, students } from "@/db/schema";
import { getClassScope, hasPermission, requireStaff } from "@/lib/auth/session";
import { Card, PageHeader, StatCard, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { classScopeWhere, studentScopeWhere } from "../students/_lib/scope";
import { usableTokenWhere } from "../tokens/_lib/tokens";

export const metadata = { title: "Dashboard" };

const daysAgo = (d: number) => new Date(Date.now() - d * 864e5);

export default async function Dashboard() {
  const me = await requireStaff("dashboard.view");
  const scope = await getClassScope(me);
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(me, p);
  const sw = studentScopeWhere(scope);
  const classIds = scope.all ? null : scope.classIds;
  const n = (q: Promise<{ n: number }[]>) => q.then((r) => Number(r[0]?.n ?? 0));
  const weekAgo = daysAgo(7);
  const [active, notActivated, activeClasses, tokens, pending, inquiries, upcoming, recentSubs, recentAct] = await Promise.all([
    can("students.view") ? n(db.select({ n: count() }).from(students).where(and(eq(students.status, "active"), sw))) : 0,
    can("students.view") ? n(db.select({ n: count() }).from(students).where(and(eq(students.status, "active"), isNull(students.userId), sw))) : 0,
    n(db.select({ n: count() }).from(classes).where(and(eq(classes.status, "active"), classScopeWhere(scope)))),
    can("tokens.manage") ? n(db.select({ n: count() }).from(accessTokens).where(usableTokenWhere())) : 0,
    can("submissions.review") ? n(db.select({ n: count() }).from(assignmentSubmissions).innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId)).where(and(eq(assignmentSubmissions.status, "submitted"), classIds ? (classIds.length ? inArray(assignments.classId, classIds) : sql`false`) : undefined))) : 0,
    can("inquiries.view") ? n(db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.status, "new"))) : 0,
    db.select({ id: schedules.id, title: schedules.title, startsAt: schedules.startsAt, className: classes.name, status: schedules.status }).from(schedules).innerJoin(classes, eq(classes.id, schedules.classId)).where(and(gte(schedules.startsAt, new Date()), classIds ? (classIds.length ? inArray(schedules.classId, classIds) : sql`false`) : undefined)).orderBy(schedules.startsAt).limit(6),
    can("submissions.review") ? db.select({ id: assignmentSubmissions.id, title: assignments.title, name: students.fullName, at: assignmentSubmissions.submittedAt, status: assignmentSubmissions.status }).from(assignmentSubmissions).innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId)).innerJoin(students, eq(students.id, assignmentSubmissions.studentId)).where(and(sw, classIds ? (classIds.length ? inArray(assignments.classId, classIds) : sql`false`) : undefined)).orderBy(desc(assignmentSubmissions.submittedAt)).limit(6) : [],
    can("students.view") ? db.select({ id: activityLogs.id, type: activityLogs.type, d: activityLogs.description, at: activityLogs.createdAt, name: students.fullName }).from(activityLogs).innerJoin(students, eq(students.id, activityLogs.studentId)).where(and(gte(activityLogs.createdAt, weekAgo), isNotNull(activityLogs.studentId), sw)).orderBy(desc(activityLogs.createdAt)).limit(8) : [],
  ]);
  return (
    <>
      <PageHeader title={`Halo, ${me.name.split(" ")[0]}`} description="Ringkasan operasional hari ini." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {can("students.view") && <StatCard label="Siswa aktif" value={active} icon={<Users className="size-5" />} href="/admin/students" />}
        {can("students.view") && <StatCard label="Belum aktivasi" value={notActivated} icon={<GraduationCap className="size-5" />} href="/admin/students?account=not_activated" />}
        <StatCard label="Kelas aktif" value={activeClasses} icon={<School className="size-5" />} href="/admin/classes" />
        {can("tokens.manage") && <StatCard label="Token aktif" value={tokens} icon={<KeyRound className="size-5" />} href="/admin/tokens?status=active" />}
        {can("submissions.review") && <StatCard label="Tugas perlu dinilai" value={pending} icon={<ClipboardList className="size-5" />} href="/admin/submissions?status=submitted" />}
        {can("inquiries.view") && <StatCard label="Pesan baru" value={inquiries} icon={<Inbox className="size-5" />} href="/admin/inquiries?status=new" />}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="font-semibold text-navy-900">Jadwal mendatang</h2>
          <ul className="mt-3 divide-y divide-line text-sm">{upcoming.map((s) => <li key={s.id} className="py-2.5"><p className="font-medium text-navy-900">{s.title}</p><p className="text-muted">{s.className} · {formatDateTime(s.startsAt)}</p></li>)}{!upcoming.length && <li className="py-2 text-muted">Belum ada jadwal.</li>}</ul>
        </Card>
        {can("submissions.review") && (
          <Card className="p-5">
            <h2 className="font-semibold text-navy-900">Pengumpulan terbaru</h2>
            <ul className="mt-3 divide-y divide-line text-sm">{recentSubs.map((s) => <li key={s.id} className="flex items-center justify-between gap-2 py-2.5"><Link href={`/admin/submissions/${s.id}`} className="min-w-0"><span className="block truncate font-medium text-navy-900">{s.name}</span><span className="block truncate text-muted">{s.title}</span></Link><StatusBadge status={s.status} /></li>)}{!recentSubs.length && <li className="py-2 text-muted">Belum ada pengumpulan.</li>}</ul>
          </Card>
        )}
        {can("students.view") && (
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-semibold text-navy-900"><BookOpen className="size-4" />Aktivitas siswa (7 hari)</h2>
            <ul className="mt-3 space-y-2 text-sm">{recentAct.map((a) => <li key={a.id}><span className="font-medium text-navy-900">{a.name}</span> <span className="text-muted">{a.type.replace(/_/g, " ")}{a.d ? ` · ${a.d}` : ""}</span><span className="block text-xs text-muted">{formatDateTime(a.at)}</span></li>)}{!recentAct.length && <li className="text-muted">Belum ada aktivitas.</li>}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
