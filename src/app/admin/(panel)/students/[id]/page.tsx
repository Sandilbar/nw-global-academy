import { notFound } from "next/navigation";
import { and, count, desc, eq } from "drizzle-orm";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { accessTokens, activityLogs, assignmentSubmissions, classes, grades, guardians, lessonProgress, levels, programs, studentEnrollments, students, users } from "@/db/schema";
import { getClassScope, hasPermission, requireStaff } from "@/lib/auth/session";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmAction } from "@/components/ui/confirm";
import { FileUpload } from "@/components/ui/file-upload";
import { Avatar, Badge, Card, CardHeader, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { AcademicSelects } from "@/components/admin/academic/academic-selects";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { SecretResultAction } from "@/components/admin/academic/secret-result-action";
import { TokenGenerator } from "@/components/admin/academic/token-generator";
import { formatDate, formatDateTime } from "@/lib/utils";
import { isUuid } from "../_lib/helpers";
import { getAcademicOptions, isStudentInScope } from "../_lib/scope";
import { tokenStatus } from "../../tokens/_lib/tokens";
import { deleteEnrollmentAction, deleteGuardianAction, generateTokensAction, resetStudentPasswordAction, revokeTokenAction, saveEnrollmentAction, saveGuardianAction, setStudentAccountStatusAction, updateStudentAction } from "../_lib/actions";

const ENR = [{ value: "active", label: "Aktif" }, { value: "suspended", label: "Ditangguhkan" }, { value: "completed", label: "Selesai" }, { value: "cancelled", label: "Dibatalkan" }];

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requireStaff("students.view");
  const scope = await getClassScope(me);
  if (!(await isStudentInScope(scope, id))) notFound();
  const [st] = await db.select().from(students).where(eq(students.id, id)).limit(1);
  if (!st) notFound();
  const canManage = hasPermission(me, "students.manage");
  const canToken = hasPermission(me, "tokens.manage");
  const [acct, enr, gs, toks, opts, done, subs, gr, act] = await Promise.all([
    st.userId ? db.select({ status: users.status, lastLoginAt: users.lastLoginAt, username: users.username, email: users.email, mustChangePassword: users.mustChangePassword }).from(users).where(eq(users.id, st.userId)).then((r) => r[0]) : null,
    db.select({ e: studentEnrollments, program: programs.name, level: levels.name, className: classes.name }).from(studentEnrollments).innerJoin(programs, eq(programs.id, studentEnrollments.programId)).leftJoin(levels, eq(levels.id, studentEnrollments.levelId)).leftJoin(classes, eq(classes.id, studentEnrollments.classId)).where(eq(studentEnrollments.studentId, id)).orderBy(desc(studentEnrollments.createdAt)),
    db.select().from(guardians).where(eq(guardians.studentId, id)),
    canToken ? db.select().from(accessTokens).where(eq(accessTokens.studentId, id)).orderBy(desc(accessTokens.createdAt)).limit(20) : [],
    getAcademicOptions(),
    db.select({ n: count() }).from(lessonProgress).where(and(eq(lessonProgress.studentId, id), eq(lessonProgress.status, "completed"))).then((r) => Number(r[0].n)),
    db.select({ n: count() }).from(assignmentSubmissions).where(eq(assignmentSubmissions.studentId, id)).then((r) => Number(r[0].n)),
    db.select().from(grades).where(eq(grades.studentId, id)).orderBy(desc(grades.createdAt)).limit(10),
    db.select().from(activityLogs).where(eq(activityLogs.studentId, id)).orderBy(desc(activityLogs.createdAt)).limit(10),
  ]);
  const hasActiveToken = toks.some((t) => tokenStatus(t) === "active");
  const seated = enr.find((x) => x.e.classId)?.e.classId ?? null;
  const enrForm = (d?: (typeof enr)[number]["e"]) => (
    <div className="grid gap-4">
      <AcademicSelects programs={opts.programs} levels={opts.levels} classes={opts.classes} defaults={d} programRequired seatedClassId={seated} />
      <Select name="status" label="Status" options={ENR} defaultValue={d?.status ?? "active"} required />
      <div className="grid grid-cols-2 gap-4"><Input name="startDate" type="date" label="Mulai" defaultValue={d?.startDate ?? ""} /><Input name="endDate" type="date" label="Selesai" defaultValue={d?.endDate ?? ""} /></div>
    </div>
  );
  const gForm = (g?: (typeof gs)[number]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input name="name" label="Nama" required defaultValue={g?.name ?? ""} />
      <Input name="relationship" label="Hubungan" defaultValue={g?.relationship ?? ""} />
      <Input name="phone" label="No. HP" defaultValue={g?.phone ?? ""} />
      <Input name="email" type="email" label="Email" defaultValue={g?.email ?? ""} />
      <Checkbox name="isPrimary" label="Kontak utama" defaultChecked={g?.isPrimary ?? true} />
    </div>
  );
  return (
    <>
      <PageHeader
        title={st.fullName}
        breadcrumb={[{ label: "Siswa", href: "/admin/students" }, { label: st.studentCode }]}
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{st.studentCode}</span><StatusBadge status={st.status} />{acct ? (acct.status === "active" ? <Badge tone="success">Akun aktif</Badge> : <Badge tone="danger">Akun dinonaktifkan</Badge>) : <Badge>Belum aktivasi</Badge>}{st.isDemo && <Badge tone="warning">DEMO</Badge>}</span>}
        actions={
          <>
            {canToken && !st.userId && <TokenGenerator action={generateTokensAction} fixedStudent={{ id, name: st.fullName, hasActiveToken }} triggerLabel={hasActiveToken ? "Buat ulang token" : "Buat token aktivasi"} triggerVariant="accent" />}
            {canManage && st.userId && <SecretResultAction action={resetStudentPasswordAction.bind(null, id)} label="Reset password" icon={<KeyRound className="size-4" />} title="Reset password siswa?" description="Password sementara akan dibuat dan semua sesi siswa diakhiri. Siswa wajib mengganti password saat login." resultTitle="Password sementara" resultNote="Berikan ke siswa secara pribadi. Password ini tidak akan ditampilkan lagi." />}
            {canManage && st.userId && acct && <ConfirmAction action={setStudentAccountStatusAction.bind(null, id, acct.status === "active" ? "inactive" : "active")} label={acct.status === "active" ? "Nonaktifkan akun" : "Aktifkan akun"} title={acct.status === "active" ? "Nonaktifkan akun siswa?" : "Aktifkan kembali akun?"} description={acct.status === "active" ? "Siswa tidak bisa login sampai diaktifkan kembali." : undefined} variant={acct.status === "active" ? "danger" : "primary"} size="sm" />}
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <Card className="p-6">
            <CardHeader title="Profil" />
            <ActionForm action={updateStudentAction.bind(null, id)} className="mt-4 grid gap-4 md:grid-cols-2">
              <fieldset disabled={!canManage} className="contents">
                <div className="flex items-center gap-4 md:col-span-2"><Avatar name={st.fullName} src={st.photoUrl} size={56} /><FileUpload urlName="photoUrl" label="Foto" purpose="avatar" visibility="private" accept="image/jpeg,image/png,image/webp" defaultUrl={st.photoUrl} className="flex-1" /></div>
                <Input name="fullName" label="Nama lengkap" required defaultValue={st.fullName} />
                <Input name="nickname" label="Nama panggilan" defaultValue={st.nickname ?? ""} />
                <Input name="email" type="email" label="Email" defaultValue={st.email ?? ""} />
                <Input name="phone" label="No. HP" defaultValue={st.phone ?? ""} />
                <Input name="birthDate" type="date" label="Tanggal lahir" defaultValue={st.birthDate ?? ""} />
                <Input name="school" label="Sekolah" defaultValue={st.school ?? ""} />
                <Input name="enrollmentDate" type="date" label="Tanggal bergabung" defaultValue={st.enrollmentDate ?? ""} />
                <Select name="status" label="Status siswa" defaultValue={st.status} options={[{ value: "active", label: "Aktif" }, { value: "inactive", label: "Nonaktif" }, { value: "graduated", label: "Lulus" }, { value: "archived", label: "Diarsipkan" }]} />
                <Checkbox name="allowPhoneEdit" label="Siswa boleh mengubah no. HP" defaultChecked={st.allowPhoneEdit} />
                <Textarea name="notes" label="Catatan internal" defaultValue={st.notes ?? ""} className="md:col-span-2" />
                {canManage && <div className="md:col-span-2"><SubmitButton>Simpan</SubmitButton></div>}
              </fieldset>
            </ActionForm>
          </Card>
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3"><h2 className="font-semibold text-navy-900">Program & kelas</h2>{canManage && <DialogForm action={saveEnrollmentAction.bind(null, id, null)} title="Tambah pendaftaran" triggerLabel="Tambah" triggerIcon={<Plus className="size-4" />} triggerVariant="secondary">{enrForm()}</DialogForm>}</div>
            <Table>
              <thead><tr><Th>Program</Th><Th>Kelas</Th><Th>Status</Th><Th>Periode</Th><Th /></tr></thead>
              <tbody>
                {enr.map(({ e, program, level, className }) => (
                  <tr key={e.id}>
                    <Td><span className="font-medium text-navy-900">{program}</span>{level && <span className="block text-xs text-muted">{level}</span>}</Td>
                    <Td>{className ?? "–"}</Td>
                    <Td><StatusBadge status={e.status} /></Td>
                    <Td className="text-xs">{e.startDate ? formatDate(e.startDate) : "–"}{e.endDate ? ` – ${formatDate(e.endDate)}` : ""}</Td>
                    <Td className="text-right whitespace-nowrap">{canManage && <><DialogForm action={saveEnrollmentAction.bind(null, id, e.id)} title="Edit pendaftaran" triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost">{enrForm(e)}</DialogForm><ConfirmAction action={deleteEnrollmentAction.bind(null, id, e.id)} label={<Trash2 className="size-4" />} title="Hapus pendaftaran?" description="Siswa akan dikeluarkan dari kelas terkait." variant="ghost" size="sm" /></>}</Td>
                  </tr>
                ))}
                {!enr.length && <tr><Td colSpan={5} className="text-center text-muted">Belum terdaftar di program.</Td></tr>}
              </tbody>
            </Table>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold text-navy-900">Orang tua / wali</h2>{canManage && <DialogForm action={saveGuardianAction.bind(null, id, null)} title="Tambah wali" triggerLabel="Tambah" triggerIcon={<Plus className="size-4" />} triggerVariant="secondary">{gForm()}</DialogForm>}</div>
            <ul className="mt-3 divide-y divide-line">
              {gs.map((g) => <li key={g.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><span className="font-medium text-navy-900">{g.name}</span>{g.relationship && ` · ${g.relationship}`}{g.isPrimary && <Badge tone="gold" className="ml-2">Utama</Badge>}<span className="block text-muted">{[g.phone, g.email].filter(Boolean).join(" · ")}</span></span>{canManage && <span className="flex"><DialogForm action={saveGuardianAction.bind(null, id, g.id)} title="Edit wali" triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost">{gForm(g)}</DialogForm><ConfirmAction action={deleteGuardianAction.bind(null, id, g.id)} label={<Trash2 className="size-4" />} title="Hapus wali?" variant="ghost" size="sm" /></span>}</li>)}
              {!gs.length && <li className="py-3 text-sm text-muted">Belum ada data wali.</li>}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-semibold text-navy-900">Akun</h2>
            {acct ? <dl className="mt-3 grid grid-cols-[8rem_1fr] gap-y-1 text-sm"><dt className="text-muted">Login</dt><dd className="font-mono">{acct.username}{acct.email ? ` / ${acct.email}` : ""}</dd><dt className="text-muted">Login terakhir</dt><dd>{acct.lastLoginAt ? formatDateTime(acct.lastLoginAt) : "Belum pernah"}</dd>{acct.mustChangePassword && <><dt className="text-muted">Catatan</dt><dd className="text-warning-600">Wajib ganti password</dd></>}</dl> : <p className="mt-2 text-sm text-muted">Siswa belum mengaktifkan akun. Buat token aktivasi dan berikan kepada siswa.</p>}
          </Card>
          {canToken && (
            <Card className="overflow-hidden">
              <h2 className="p-5 pb-3 font-semibold text-navy-900">Riwayat token</h2>
              <Table>
                <thead><tr><Th>Token</Th><Th>Status</Th><Th>Dibuat</Th><Th /></tr></thead>
                <tbody>
                  {toks.map((t) => { const s = tokenStatus(t); return <tr key={t.id}><Td className="font-mono text-sm">…{t.tokenHint}</Td><Td><StatusBadge status={s} /></Td><Td className="text-xs">{formatDateTime(t.createdAt)}{t.usedAt && <span className="block">Dipakai {formatDateTime(t.usedAt)}</span>}{t.expiresAt && s === "active" && <span className="block">s/d {formatDate(t.expiresAt)}</span>}</Td><Td>{s === "active" && <ConfirmAction action={revokeTokenAction.bind(null, t.id)} label="Cabut" title="Cabut token?" description="Token tidak bisa dipakai lagi." variant="ghost" size="sm" />}</Td></tr>; })}
                  {!toks.length && <tr><Td colSpan={4} className="text-center text-muted">Belum ada token.</Td></tr>}
                </tbody>
              </Table>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="font-semibold text-navy-900">Ringkasan belajar</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-paper p-3"><p className="text-muted">Materi selesai</p><p className="font-display text-xl font-bold">{done}</p></div><div className="rounded-xl bg-paper p-3"><p className="text-muted">Tugas dikumpulkan</p><p className="font-display text-xl font-bold">{subs}</p></div></div>
            {gr.length > 0 && <ul className="mt-4 divide-y divide-line text-sm">{gr.map((g) => <li key={g.id} className="flex justify-between py-2"><span>{g.title}</span><span className="font-semibold">{g.score}/{g.maxScore}</span></li>)}</ul>}
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold text-navy-900">Aktivitas terakhir</h2>
            <ul className="mt-3 space-y-2 text-sm">{act.map((a) => <li key={a.id} className="flex justify-between gap-2"><span>{a.type}{a.description ? ` · ${a.description}` : ""}</span><span className="shrink-0 text-xs text-muted">{formatDateTime(a.createdAt)}</span></li>)}{!act.length && <li className="text-muted">Belum ada aktivitas.</li>}</ul>
          </Card>
        </div>
      </div>
    </>
  );
}
