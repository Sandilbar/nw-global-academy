"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { AcademicSelects, type ClassOption, type LevelOption, type ProgramOption } from "@/components/admin/academic/academic-selects";
import { TokenResultDialog, type IssuedTokenView } from "@/components/admin/academic/token-results";
import { createStudentAction } from "../_lib/actions";

export function NewStudentForm({ programs, levels, classes }: { programs: ProgramOption[]; levels: LevelOption[]; classes: ClassOption[] }) {
  const router = useRouter();
  const [res, setRes] = useState<{ id: string; tokens: IssuedTokenView[] } | null>(null);
  const h = "md:col-span-2 mt-2 border-t border-line pt-5 text-sm font-semibold text-navy-900";
  return (
    <>
      <ActionForm action={createStudentAction} onSuccess={(s) => { const d = s.data as { id: string; tokens: IssuedTokenView[] }; if (d.tokens.length) setRes(d); else router.push(`/admin/students/${d.id}`); }} className="grid gap-5 md:grid-cols-2">
        <p className={h.replace("mt-2 border-t border-line pt-5 ", "")}>Data siswa</p>
        <Input name="fullName" label="Nama lengkap" required />
        <Input name="nickname" label="Nama panggilan" />
        <Input name="email" type="email" label="Email" />
        <Input name="phone" label="No. HP" inputMode="tel" />
        <Input name="birthDate" type="date" label="Tanggal lahir" />
        <Input name="school" label="Sekolah" />
        <Input name="enrollmentDate" type="date" label="Tanggal bergabung" />
        <Checkbox name="allowPhoneEdit" label="Siswa boleh mengubah no. HP sendiri" defaultChecked className="self-end" />
        <Textarea name="notes" label="Catatan internal" className="md:col-span-2" />
        <p className={h}>Program & kelas</p>
        <AcademicSelects programs={programs} levels={levels} classes={classes} className="md:col-span-2" />
        <p className={h}>Orang tua / wali (opsional)</p>
        <Input name="guardianName" label="Nama wali" />
        <Input name="guardianRelationship" label="Hubungan" placeholder="Ibu, Ayah, …" />
        <Input name="guardianPhone" label="No. HP wali" inputMode="tel" />
        <Checkbox name="generateToken" label="Langsung buat token aktivasi" hint="Butuh program. Token hanya ditampilkan sekali." className="self-end" />
        <div className="md:col-span-2"><SubmitButton>Simpan siswa</SubmitButton></div>
      </ActionForm>
      {res && <TokenResultDialog open onClose={() => router.push(`/admin/students/${res.id}`)} tokens={res.tokens} />}
    </>
  );
}
