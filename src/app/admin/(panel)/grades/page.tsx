import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { classStudents, classes, grades, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { ConfirmAction } from "@/components/ui/confirm";
import { Badge, Card, EmptyState, PageHeader, Pagination, Table, Td, Th } from "@/components/ui/primitives";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { formatDate } from "@/lib/utils";
import { classesScopeSql, getLearningScope, studentsScopeSql } from "@/components/admin/learning/server/scope";
import { addManualGradeAction, deleteManualGradeAction } from "./actions";

export const metadata = { title: "Nilai" };
const SRC = { assignment: "Tugas", assessment: "Quiz/Ujian", manual: "Manual" } as const;

export default async function Grades({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("grades.manage");
  const s = await searchParams;
  const cls = sp(s, "class") ?? "";
  const { page, perPage, offset } = getPage(s, 40);
  const scope = await getLearningScope(me);
  const classList = await db.select({ value: classes.id, label: classes.name }).from(classes).where(classesScopeSql(scope)).orderBy(asc(classes.name));
  const classFilter = /^[0-9a-f-]{36}$/i.test(cls) ? inArray(grades.studentId, db.select({ id: classStudents.studentId }).from(classStudents).where(eq(classStudents.classId, cls))) : undefined;
  const rows = await db.select({ g: grades, name: students.fullName, code: students.studentCode }).from(grades).innerJoin(students, eq(students.id, grades.studentId)).where(and(studentsScopeSql(scope, grades.studentId), classFilter)).orderBy(desc(grades.createdAt)).limit(perPage + 1).offset(offset);
  const studs = await db.select({ value: students.id, label: students.fullName }).from(students).where(and(eq(students.status, "active"), studentsScopeSql(scope, students.id))).orderBy(asc(students.fullName));
  return (
    <>
      <PageHeader title="Nilai" description="Nilai tugas dan quiz masuk otomatis. Tambahkan nilai manual untuk speaking test, partisipasi, dll." actions={
        <DialogForm action={addManualGradeAction} title="Tambah nilai manual" triggerLabel="Nilai manual" triggerIcon={<Plus className="size-4" />}>
          <div className="grid gap-4">
            <Select name="studentId" label="Siswa" required options={studs} placeholder="Pilih siswa…" />
            <Select name="classId" label="Kelas" options={classList} placeholder="—" />
            <Input name="title" label="Penilaian" required placeholder="mis. Speaking Test Unit 3" />
            <div className="grid grid-cols-2 gap-4"><Input name="score" type="number" step="0.5" label="Nilai" required /><Input name="maxScore" type="number" label="Maks." defaultValue={100} required /></div>
            <Textarea name="feedback" label="Catatan" rows={3} />
          </div>
        </DialogForm>
      } />
      <form className="mb-4 flex gap-2"><select name="class" defaultValue={cls} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm"><option value="">Semua kelas</option>{classList.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select><button className={buttonClass("secondary", "md", "h-10")}>Terapkan</button></form>
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Siswa</Th><Th>Penilaian</Th><Th>Jenis</Th><Th>Nilai</Th><Th>Tanggal</Th><Th /></tr></thead>
            <tbody>{rows.slice(0, perPage).map(({ g, name, code }) => <tr key={g.id}><Td><Link href={`/admin/students/${g.studentId}`} className="font-medium text-navy-900 hover:underline">{name}</Link><span className="block font-mono text-xs text-muted">{code}</span></Td><Td className="text-sm">{g.title}</Td><Td><Badge>{SRC[g.sourceType]}</Badge></Td><Td className="font-semibold">{g.score}/{g.maxScore}</Td><Td className="text-sm">{formatDate(g.createdAt)}</Td><Td>{g.sourceType === "manual" && <ConfirmAction action={deleteManualGradeAction.bind(null, g.id)} label={<Trash2 className="size-4" />} title="Hapus nilai?" variant="ghost" size="sm" />}</Td></tr>)}</tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada nilai" />}
      <div className="mt-4"><Pagination page={page} perPage={perPage} total={offset + rows.length + (rows.length > perPage ? perPage : 0)} basePath="/admin/grades" params={{ class: cls }} /></div>
    </>
  );
}
