import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { db } from "@/db";
import { students, users } from "@/db/schema";
import { getClassScope, hasPermission, requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Avatar, Badge, Card, EmptyState, PageHeader, Pagination, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { enrollmentSummaries, readStudentFilters, STUDENT_SORTS, studentListColumns, studentOrder, studentsWithActiveToken, studentWhere } from "./_lib/queries";
import { getAcademicOptions } from "./_lib/scope";

export const metadata = { title: "Siswa" };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("students.view");
  const s = await searchParams;
  const f = readStudentFilters((k) => sp(s, k) ?? "");
  const scope = await getClassScope(me);
  const { page, perPage, offset } = getPage(s, 25);
  const where = studentWhere(f, scope);
  const [rows, [{ n }], opts] = await Promise.all([
    db.select(studentListColumns).from(students).leftJoin(users, eq(users.id, students.userId)).where(where).orderBy(...studentOrder(f.sort)).limit(perPage).offset(offset),
    db.select({ n: count() }).from(students).where(where),
    getAcademicOptions(scope),
  ]);
  const ids = rows.map((r) => r.id);
  const [enr, tok] = await Promise.all([enrollmentSummaries(ids), studentsWithActiveToken(ids)]);
  const sel = "h-10 rounded-xl border border-line-strong bg-white px-3 text-sm";
  return (
    <>
      <PageHeader title="Siswa" description={`${n} siswa`} actions={hasPermission(me, "students.manage") ? <Link href="/admin/students/new" className={buttonClass("primary")}><Plus className="size-4" />Tambah siswa</Link> : undefined} />
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={f.q} placeholder="Cari nama, ID, email, HP, wali…" className="h-10 w-full rounded-xl border border-line-strong bg-white pr-3 pl-9 text-sm" />
        </div>
        <select name="status" defaultValue={f.status} className={sel}><option value="">Status: belum diarsip</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option><option value="graduated">Lulus</option><option value="archived">Diarsipkan</option><option value="all">Semua</option></select>
        <select name="account" defaultValue={f.account} className={sel}><option value="">Akun: semua</option><option value="activated">Sudah aktivasi</option><option value="not_activated">Belum aktivasi</option><option value="disabled">Akun nonaktif</option></select>
        <select name="program" defaultValue={f.program} className={sel}><option value="">Semua program</option>{opts.programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select name="class" defaultValue={f.class} className={sel}><option value="">Semua kelas</option>{opts.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="sort" defaultValue={f.sort} className={sel}>{Object.entries(STUDENT_SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className={buttonClass("secondary", "md", "h-10")}>Terapkan</button>
      </form>
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Siswa</Th><Th>Program · Kelas</Th><Th>Status</Th><Th>Akun</Th><Th>Login terakhir</Th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-sky-50/40">
                  <Td><Link href={`/admin/students/${r.id}`} className="flex items-center gap-3"><Avatar name={r.fullName} src={r.photoUrl} size={36} /><span><span className="block font-medium text-navy-900">{r.fullName}</span><span className="font-mono text-xs text-muted">{r.studentCode}</span></span></Link></Td>
                  <Td className="text-sm">{(enr.get(r.id) ?? []).map((e, i) => <span key={i} className="block">{[e.program, e.level, e.className].filter(Boolean).join(" · ")}</span>)}</Td>
                  <Td><StatusBadge status={r.status} /></Td>
                  <Td>{r.userId ? (r.userStatus === "inactive" ? <Badge tone="danger">Dinonaktifkan</Badge> : <Badge tone="success">Aktif</Badge>) : tok.has(r.id) ? <Badge tone="info">Token dibuat</Badge> : <Badge>Belum aktivasi</Badge>}</Td>
                  <Td className="text-sm text-muted">{r.lastLoginAt ? formatDate(r.lastLoginAt) : "–"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada siswa" description={f.q ? "Tidak ada yang cocok dengan pencarian." : "Tambahkan siswa pertama, lalu buat token aktivasi."} />}
      <div className="mt-4"><Pagination page={page} perPage={perPage} total={Number(n)} basePath="/admin/students" params={{ ...f }} /></div>
    </>
  );
}
