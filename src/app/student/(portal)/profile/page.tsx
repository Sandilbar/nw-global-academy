import { eq } from "drizzle-orm";
import { db } from "@/db";
import { guardians, students } from "@/db/schema";
import { requirePortalStudent } from "../../_lib/guard";
import { getEnrollments, tutorDisplayName } from "../../_lib/queries";
import { changeStudentPasswordAction, updateStudentProfileAction } from "../../_actions/profile";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FileUpload } from "@/components/ui/file-upload";
import { Avatar, Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Profil" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ change?: string }> }) {
  const me = await requirePortalStudent({ allowMustChange: true });
  const { change } = await searchParams;
  const [[st], enr, gs] = await Promise.all([
    db.select().from(students).where(eq(students.id, me.student.id)).limit(1),
    getEnrollments(me.student.id),
    db.select({ name: guardians.name, relationship: guardians.relationship }).from(guardians).where(eq(guardians.studentId, me.student.id)),
  ]);
  const pw = (
    <Card className="p-6" id="password">
      <h2 className="font-display text-lg font-bold text-navy-900">Ganti password</h2>
      <ActionForm action={changeStudentPasswordAction} resetOnSuccess redirectTo={me.mustChangePassword ? "/student/dashboard" : undefined} className="mt-4 grid gap-4">
        <Input name="currentPassword" type="password" label="Password saat ini" autoComplete="current-password" required />
        <Input name="newPassword" type="password" label="Password baru" hint="Minimal 8 karakter, huruf dan angka." autoComplete="new-password" required />
        <Input name="confirmPassword" type="password" label="Ulangi password baru" autoComplete="new-password" required />
        <SubmitButton>Simpan password</SubmitButton>
      </ActionForm>
    </Card>
  );
  return (
    <>
      <PageHeader title="Profil" />
      {(change || me.mustChangePassword) && <div className="mb-6 rounded-2xl border border-warning-600/30 bg-warning-50 p-4 text-sm text-warning-600">Admin meminta kamu mengganti password sebelum melanjutkan.</div>}
      {me.mustChangePassword ? pw : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card className="p-6">
            <div className="flex items-center gap-4">
              <Avatar name={st.fullName} src={st.photoUrl} size={64} />
              <div><p className="font-display text-xl font-bold text-navy-900">{st.fullName}</p><p className="text-sm text-muted">ID Siswa: <span className="font-mono">{st.studentCode}</span></p></div>
            </div>
            <dl className="mt-6 grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-muted">Email</dt><dd>{st.email ?? me.email ?? "–"}</dd>
              <dt className="text-muted">Tanggal lahir</dt><dd>{st.birthDate ? formatDate(st.birthDate) : "–"}</dd>
              <dt className="text-muted">Sekolah</dt><dd>{st.school ?? "–"}</dd>
              <dt className="text-muted">Bergabung</dt><dd>{st.enrollmentDate ? formatDate(st.enrollmentDate) : "–"}</dd>
              {gs.length > 0 && <><dt className="text-muted">Wali</dt><dd>{gs.map((g) => `${g.name}${g.relationship ? ` (${g.relationship})` : ""}`).join(", ")}</dd></>}
            </dl>
            <h3 className="mt-6 text-sm font-semibold text-navy-900">Program</h3>
            <ul className="mt-2 space-y-2 text-sm">{enr.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-paper p-3"><span className="font-medium">{[e.programName, e.levelName, e.className].filter(Boolean).join(" · ")}</span><StatusBadge status={e.status} />{e.tutors.length > 0 && <span className="w-full text-xs text-muted">Tutor: {e.tutors.map(tutorDisplayName).join(", ")}</span>}</li>)}</ul>
            <p className="mt-4 text-xs text-muted">Data utama dikelola admin. Hubungi admin jika ada yang perlu diubah.</p>
          </Card>
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="font-display text-lg font-bold text-navy-900">Edit profil</h2>
              <ActionForm action={updateStudentProfileAction} className="mt-4 grid gap-4">
                <Input name="nickname" label="Nama panggilan" defaultValue={st.nickname ?? ""} />
                {st.allowPhoneEdit && <Input name="phone" label="No. HP / WhatsApp" defaultValue={st.phone ?? ""} inputMode="tel" />}
                <FileUpload name="avatarAssetId" label="Foto profil" purpose="avatar" visibility="private" accept="image/jpeg,image/png,image/webp" imagePreview />
                <SubmitButton>Simpan</SubmitButton>
              </ActionForm>
            </Card>
            {pw}
          </div>
        </div>
      )}
    </>
  );
}
