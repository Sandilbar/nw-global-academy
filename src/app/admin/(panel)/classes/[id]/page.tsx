import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { classStudents, classes, schedules, students, tutorAssignments, tutors } from "@/db/schema";
import { getClassScope, hasPermission, requireStaff } from "@/lib/auth/session";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm";
import { Avatar, Card, PageHeader, StatusBadge, Table, Td } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { getAcademicOptions, canSeeClass } from "../../students/_lib/scope";
import { isUuid } from "../../students/_lib/helpers";
import { deleteClassAction, saveClassAction } from "../actions";
import { ClassForm } from "../class-form";

export default async function ClassDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requireStaff("students.view");
  if (!canSeeClass(await getClassScope(me), id)) notFound();
  const [c] = await db.select().from(classes).where(eq(classes.id, id)).limit(1);
  if (!c) notFound();
  const canEdit = hasPermission(me, "academics.manage");
  const [o, t, ta, roster, sch] = await Promise.all([
    getAcademicOptions(),
    db.select({ id: tutors.id, name: tutors.name, status: tutors.status }).from(tutors).orderBy(asc(tutors.name)),
    db.select({ tutorId: tutorAssignments.tutorId, role: tutorAssignments.role }).from(tutorAssignments).where(eq(tutorAssignments.classId, id)),
    db.select({ id: students.id, name: students.fullName, code: students.studentCode, photo: students.photoUrl, status: students.status }).from(classStudents).innerJoin(students, eq(students.id, classStudents.studentId)).where(eq(classStudents.classId, id)).orderBy(asc(students.fullName)),
    db.select().from(schedules).where(eq(schedules.classId, id)).orderBy(desc(schedules.startsAt)).limit(20),
  ]);
  return (
    <>
      <PageHeader title={c.name} breadcrumb={[{ label: "Kelas", href: "/admin/classes" }, { label: c.name }]} description={<span className="flex items-center gap-2"><StatusBadge status={c.status} />{roster.length}/{c.capacity} siswa</span>} actions={canEdit ? <ConfirmAction action={deleteClassAction.bind(null, id)} label={<><Trash2 className="size-4" />Hapus</>} title="Hapus kelas?" description="Hanya kelas tanpa siswa yang bisa dihapus." variant="danger" size="sm" redirectTo="/admin/classes" /> : undefined} />
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card className="p-6"><ClassForm action={saveClassAction.bind(null, id)} programs={o.programs} levels={o.levels} tutors={t} value={c} tutorValue={ta} defaultCapacity={c.capacity} disabled={!canEdit} /></Card>
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3"><h2 className="font-semibold text-navy-900">Siswa ({roster.length}/{c.capacity})</h2>{hasPermission(me, "students.manage") && <Link href="/admin/students/new" className={buttonClass("secondary", "sm")}><Plus className="size-4" />Siswa baru</Link>}</div>
            <ul className="divide-y divide-line">{roster.map((s) => <li key={s.id}><Link href={`/admin/students/${s.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-sky-50/50"><Avatar name={s.name} src={s.photo} size={32} /><span className="flex-1"><span className="block text-sm font-medium text-navy-900">{s.name}</span><span className="font-mono text-xs text-muted">{s.code}</span></span><StatusBadge status={s.status} /></Link></li>)}{!roster.length && <li className="px-5 py-4 text-sm text-muted">Belum ada siswa. Tambahkan dari halaman detail siswa (Program & kelas).</li>}</ul>
          </Card>
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3"><h2 className="font-semibold text-navy-900">Jadwal</h2>{canEdit && <Link href="/admin/schedules/new" className={buttonClass("secondary", "sm")}><Plus className="size-4" />Tambah</Link>}</div>
            <Table><tbody>{sch.map((s) => <tr key={s.id}><Td className="text-sm">{formatDateTime(s.startsAt)}</Td><Td className="text-sm">{canEdit ? <Link href={`/admin/schedules/${s.id}`} className="hover:underline">{s.title}</Link> : s.title}</Td><Td><StatusBadge status={s.status} /></Td></tr>)}{!sch.length && <tr><Td className="text-sm text-muted">Belum ada jadwal.</Td></tr>}</tbody></Table>
          </Card>
        </div>
      </div>
    </>
  );
}
