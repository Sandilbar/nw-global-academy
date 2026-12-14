"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { Button } from "./button";
import { Dialog } from "./dialog";

/**
 * Button that asks for confirmation, then calls a bound Server Action
 * (e.g. `deleteThing.bind(null, id)` returning ActionState). Shows toast & refreshes.
 */
export function ConfirmAction({
  action,
  label,
  title = "Apakah Anda yakin?",
  description,
  confirmLabel = "Ya, lanjutkan",
  variant = "danger",
  size = "sm",
  className,
  icon,
  redirectTo,
}: {
  action: () => Promise<ActionState>;
  label: React.ReactNode;
  title?: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  variant?: "danger" | "primary" | "secondary" | "ghost" | "accent";
  size?: "sm" | "md";
  className?: string;
  icon?: React.ReactNode;
  redirectTo?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const done = useRef(false);
  return (
    <>
      <Button variant={variant === "danger" ? "ghost" : variant} size={size} className={className} onClick={() => setOpen(true)}>
        {icon}
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        {description && <div className="text-sm text-muted">{description}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Batal
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await action();
                done.current = true;
                (r.ok ? toast.success : toast.error)(r.message ?? (r.ok ? "Berhasil." : "Gagal."));
                if (r.ok) {
                  setOpen(false);
                  if (redirectTo) router.push(redirectTo);
                  else router.refresh();
                }
              })
            }
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
