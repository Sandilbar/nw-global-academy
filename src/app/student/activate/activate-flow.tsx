"use client";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { activateAccountAction, checkActivationTokenAction } from "../_actions/auth";

type Info = { token: string; name: string; program: string | null; level: string | null; className: string | null; needsEmail: boolean };

export function ActivateFlow() {
  const [info, setInfo] = useState<Info | null>(null);
  if (!info)
    return (
      <ActionForm action={checkActivationTokenAction} onSuccess={(s: ActionState) => setInfo(s.data as Info)} className="grid gap-4">
        <Input name="token" label="Token aktivasi" placeholder="NWG-XXXX-XXXX-XXXX-XXXX" autoComplete="one-time-code" spellCheck={false} className="font-mono uppercase" required autoFocus />
        <SubmitButton size="lg" className="w-full" pendingText="Memeriksa token…">Periksa token</SubmitButton>
      </ActionForm>
    );
  return (
    <div>
      <div className="rounded-2xl border border-success-600/20 bg-success-50 p-5">
        <p className="flex items-center gap-2 font-semibold text-success-600"><CheckCircle2 className="size-5" />Token valid</p>
        <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-1 text-sm">
          <dt className="text-muted">Nama</dt><dd className="font-medium text-navy-900">{info.name}</dd>
          {info.program && (<><dt className="text-muted">Program</dt><dd className="text-navy-900">{info.program}{info.level ? ` · ${info.level}` : ""}</dd></>)}
          {info.className && (<><dt className="text-muted">Kelas</dt><dd className="text-navy-900">{info.className}</dd></>)}
        </dl>
        <p className="mt-3 text-xs text-muted">Bukan kamu? Hubungi admin sebelum melanjutkan.</p>
      </div>
      <ActionForm action={activateAccountAction} className="mt-6 grid gap-4">
        <input type="hidden" name="token" value={info.token} />
        {info.needsEmail && <Input name="email" type="email" label="Email (opsional)" hint="Bisa dipakai untuk login selain ID Siswa." autoComplete="email" />}
        <Input name="password" type="password" label="Buat password" hint="Minimal 8 karakter, kombinasi huruf dan angka." autoComplete="new-password" required />
        <Input name="confirmPassword" type="password" label="Ulangi password" autoComplete="new-password" required />
        <SubmitButton size="lg" className="w-full" pendingText="Mengaktifkan…">Aktifkan akun</SubmitButton>
        <button type="button" onClick={() => setInfo(null)} className="text-sm text-muted hover:text-navy-900">Gunakan token lain</button>
      </ActionForm>
    </div>
  );
}
