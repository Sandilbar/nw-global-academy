"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { History, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";
import { TokenResultDialog, type IssuedTokenView } from "./token-results";

type Opt = { value: string; label: string };
type Mode = "student" | "class" | "batch" | "program";

const MODE_LABEL: Record<Mode, string> = {
  student: "Satu siswa",
  class: "Per kelas",
  batch: "Per batch",
  program: "Per program",
};

/**
 * Generate activation tokens (single student or in bulk). The Server Action returns the raw tokens
 * once in `data.tokens`; they are kept only in this component's memory (re-openable until reload).
 */
export function TokenGenerator({
  action,
  triggerLabel = "Buat token",
  triggerVariant = "primary",
  triggerSize = "sm",
  title = "Buat token aktivasi",
  students,
  classes,
  batches,
  programs,
  fixedStudent,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  triggerLabel?: string;
  triggerVariant?: "primary" | "accent" | "secondary";
  triggerSize?: "sm" | "md";
  title?: string;
  students?: Opt[];
  classes?: Opt[];
  batches?: Opt[];
  programs?: Opt[];
  /** single-student mode (student detail page) */
  fixedStudent?: { id: string; name: string; hasActiveToken: boolean };
}) {
  const modes = (["student", "class", "batch", "program"] as Mode[]).filter((m) =>
    m === "student" ? !!students : m === "class" ? !!classes : m === "batch" ? !!batches : !!programs,
  );
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(fixedStudent ? "student" : (modes[0] ?? "student"));
  const [result, setResult] = useState<{ tokens: IssuedTokenView[]; skipped: number } | null>(null);
  const [showResult, setShowResult] = useState(false);

  const onSuccess = (s: ActionState) => {
    const tokens = (s.data?.tokens as IssuedTokenView[] | undefined) ?? [];
    setOpen(false);
    if (tokens.length) {
      setResult({ tokens, skipped: Number(s.data?.skipped ?? 0) });
      setShowResult(true);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant={triggerVariant} size={triggerSize} onClick={() => setOpen(true)}>
          <KeyRound className="size-4" /> {triggerLabel}
        </Button>
        {result && !showResult && (
          <Button variant="ghost" size={triggerSize} onClick={() => setShowResult(true)}>
            <History className="size-4" /> Lihat token terakhir
          </Button>
        )}
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} title={title} size="lg">
        <ActionForm action={action} onSuccess={onSuccess} className="grid gap-4">
          {fixedStudent ? (
            <>
              <input type="hidden" name="mode" value="student" />
              <input type="hidden" name="studentId" value={fixedStudent.id} />
              <p className="text-sm text-muted">
                Token untuk <strong className="text-navy-900">{fixedStudent.name}</strong>. Siswa memakai token ini satu kali di halaman aktivasi untuk membuat password.
              </p>
            </>
          ) : (
            <>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-navy-800">Buat untuk</legend>
                <div className="flex flex-wrap gap-2">
                  {modes.map((m) => (
                    <label
                      key={m}
                      className={cn(
                        "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                        mode === m ? "border-navy-800 bg-navy-800 text-white" : "border-line-strong bg-white text-navy-800 hover:bg-sky-50",
                      )}
                    >
                      <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
                      {MODE_LABEL[m]}
                    </label>
                  ))}
                </div>
              </fieldset>
              {mode === "student" && (
                <Select name="studentId" label="Siswa" required options={students ?? []} placeholder="— Pilih siswa —" hint="Hanya siswa yang belum mengaktifkan akun." />
              )}
              {mode === "class" && <Select name="classId" label="Kelas" required options={classes ?? []} placeholder="— Pilih kelas —" />}
              {mode === "batch" && <Select name="batchKey" label="Batch kelas" required options={batches ?? []} placeholder="— Pilih batch —" hint="Semua kelas dengan batch ini." />}
              {mode === "program" && <Select name="programId" label="Program" required options={programs ?? []} placeholder="— Pilih program —" />}
              {mode !== "student" && (
                <p className="rounded-lg bg-sky-50 p-3 text-xs text-navy-800">
                  Token dibuat untuk siswa berstatus aktif dengan pendaftaran aktif, yang belum mengaktifkan akun dan belum memiliki token aktif (kecuali opsi &quot;ganti token&quot; dicentang).
                </p>
              )}
            </>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="expiresOn" type="date" label="Berlaku sampai (opsional)" hint="Kosongkan bila token tidak kedaluwarsa. Berakhir pukul 23.59 WITA." />
            <Input name="batchLabel" label="Label batch (opsional)" placeholder="mis. Batch Januari 2027" maxLength={80} />
          </div>
          {(!fixedStudent || fixedStudent.hasActiveToken) && (
            <Checkbox
              name="replace"
              label="Ganti token aktif yang sudah ada"
              hint="Token lama yang belum dipakai akan dicabut dan diganti token baru."
              defaultChecked={!!fixedStudent?.hasActiveToken}
            />
          )}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <SubmitButton pendingText="Membuat token…">
              <KeyRound className="size-4" /> Buat token
            </SubmitButton>
          </div>
        </ActionForm>
      </Dialog>

      {result && <TokenResultDialog open={showResult} onClose={() => setShowResult(false)} tokens={result.tokens} skipped={result.skipped} />}
    </>
  );
}

/** Button that calls a bound action returning `data.tokens` (e.g. regenerate) and shows the result once. */
export function TokenActionButton({
  action,
  label,
  confirmTitle,
  confirmText,
  variant = "ghost",
  icon,
}: {
  action: () => Promise<ActionState>;
  label: string;
  confirmTitle: string;
  confirmText: React.ReactNode;
  variant?: "ghost" | "secondary" | "primary";
  icon?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [tokens, setTokens] = useState<IssuedTokenView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        {icon}
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={confirmTitle}>
        <div className="text-sm text-muted">{confirmText}</div>
        {error && <p className="mt-3 text-sm text-danger-600">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Batal
          </Button>
          <Button
            disabled={pending}
            onClick={async () => {
              setPending(true);
              setError(null);
              try {
                const r = await action();
                if (r.ok) {
                  setOpen(false);
                  setTokens((r.data?.tokens as IssuedTokenView[] | undefined) ?? []);
                  if (r.message) toast.success(r.message);
                  router.refresh();
                } else setError(r.message ?? "Gagal.");
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? "Memproses…" : "Ya, lanjutkan"}
          </Button>
        </div>
      </Dialog>
      {tokens && <TokenResultDialog open={tokens.length > 0} onClose={() => setTokens([])} tokens={tokens} />}
    </>
  );
}
