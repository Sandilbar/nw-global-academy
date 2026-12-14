"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { Input } from "@/components/ui/field";
import { createStaffAction } from "./actions";
import type { ActionState } from "@/lib/action-state";
import { CopyButton } from "@/components/admin/academic/copy-button";

export function CreateStaffButton({ roleChecks }: { roleChecks: React.ReactNode }) {
  const [secrets, setSecrets] = useState<{ label: string; value: string }[] | null>(null);
  const action = async (p: ActionState, fd: FormData) => {
    const r = await createStaffAction(p, fd);
    if (r.ok) setSecrets(r.data?.secrets as { label: string; value: string }[]);
    return r;
  };
  return (
    <>
      <DialogForm action={action} title="Tambah akun staf" triggerLabel="Tambah staf" triggerIcon={<Plus className="size-4" />}>
        <div className="grid gap-4"><Input name="name" label="Nama" required /><Input name="email" type="email" label="Email" required /><Input name="phone" label="Telepon" />{roleChecks}<p className="text-xs text-muted">Password sementara dibuat otomatis dan hanya ditampilkan sekali. User wajib menggantinya saat login.</p></div>
      </DialogForm>
      {secrets && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lift">
            <h2 className="font-semibold text-navy-900">Akun dibuat</h2>
            <p className="mt-1 text-sm text-warning-600">Simpan sekarang — password tidak akan ditampilkan lagi.</p>
            <dl className="mt-4 space-y-3">{secrets.map((s) => <div key={s.label}><dt className="text-xs text-muted">{s.label}</dt><dd className="flex items-center justify-between gap-2 rounded-lg bg-paper p-2 font-mono text-sm">{s.value}<CopyButton value={s.value} /></dd></div>)}</dl>
            <button onClick={() => setSecrets(null)} className="mt-5 h-10 w-full rounded-full bg-navy-900 text-sm font-semibold text-white">Selesai</button>
          </div>
        </div>
      )}
    </>
  );
}
