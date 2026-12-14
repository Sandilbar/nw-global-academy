"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/action-state";
import { CopyButton } from "./copy-button";

export type SecretItem = { label: string; value: string; secret?: boolean };

/**
 * Confirm → call a bound Server Action → show `data.secrets` (e.g. a temporary password) ONCE.
 */
export function SecretResultAction({
  action,
  label,
  icon,
  title,
  description,
  confirmLabel = "Ya, lanjutkan",
  resultTitle,
  resultNote,
  variant = "secondary",
}: {
  action: () => Promise<ActionState>;
  label: string;
  icon?: React.ReactNode;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  resultTitle: string;
  resultNote?: React.ReactNode;
  variant?: "secondary" | "ghost" | "primary";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [secrets, setSecrets] = useState<SecretItem[] | null>(null);

  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        {icon}
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <div className="text-sm text-muted">{description}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Batal
          </Button>
          <Button
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                const r = await action();
                if (!r.ok) {
                  toast.error(r.message ?? "Gagal.");
                  return;
                }
                setOpen(false);
                if (r.message) toast.success(r.message);
                setSecrets((r.data?.secrets as SecretItem[] | undefined) ?? []);
                router.refresh();
              } finally {
                setPending(false);
              }
            }}
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </div>
      </Dialog>
      <Dialog open={!!secrets && secrets.length > 0} onClose={() => setSecrets(null)} title={resultTitle}>
        <div className="flex gap-3 rounded-lg border border-warning-600/30 bg-warning-50 p-3 text-sm text-warning-600">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>Data ini hanya ditampilkan sekali. Catat atau salin sekarang lalu sampaikan secara pribadi.</p>
        </div>
        <dl className="mt-4 space-y-3">
          {(secrets ?? []).map((s) => (
            <div key={s.label} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-4 py-3">
              <div className="min-w-0">
                <dt className="text-xs text-muted">{s.label}</dt>
                <dd className={s.secret ? "font-mono text-lg tracking-wider text-navy-900 select-all" : "font-medium text-navy-900 select-all"}>{s.value}</dd>
              </div>
              <CopyButton value={s.value} compact label={`Salin ${s.label}`} />
            </div>
          ))}
        </dl>
        {resultNote && <div className="mt-4 text-sm text-muted">{resultNote}</div>}
        <div className="mt-6 flex justify-end">
          <Button variant="secondary" onClick={() => setSecrets(null)}>
            Selesai
          </Button>
        </div>
      </Dialog>
    </>
  );
}
