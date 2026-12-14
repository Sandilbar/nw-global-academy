"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { iconBtnCls } from "./styles";

/**
 * Runs a (bound) Server Action returning ActionState: toast + refresh, or navigate to `data.href` when the
 * action returns one (e.g. "duplicate" → open the copy). Optional confirmation dialog.
 */
export function ActionButton({
  action,
  children,
  confirm,
  variant = "secondary",
  size = "sm",
  icon,
  className,
  label,
}: {
  action: () => Promise<ActionState>;
  children?: React.ReactNode;
  confirm?: { title: string; description?: React.ReactNode; confirmLabel?: string; danger?: boolean };
  variant?: "primary" | "secondary" | "ghost" | "accent" | "danger" | "icon";
  size?: "sm" | "md";
  icon?: React.ReactNode;
  className?: string;
  /** accessible label (required for icon-only buttons) */
  label?: string;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const run = () =>
    start(async () => {
      const r = await action();
      (r.ok ? toast.success : toast.error)(r.message ?? (r.ok ? "Berhasil." : "Gagal."));
      if (r.ok) {
        setOpen(false);
        const href = r.data?.href;
        if (typeof href === "string" && href.startsWith("/admin/")) router.push(href);
        else router.refresh();
      }
    });

  const trigger =
    variant === "icon" ? (
      <button type="button" className={cn(iconBtnCls, className)} onClick={() => (confirm ? setOpen(true) : run())} disabled={pending} aria-label={label} title={label}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      </button>
    ) : (
      <Button variant={variant} size={size} className={className} onClick={() => (confirm ? setOpen(true) : run())} disabled={pending} aria-label={label}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
        {children}
      </Button>
    );

  return (
    <>
      {trigger}
      {confirm && (
        <Dialog open={open} onClose={() => setOpen(false)} title={confirm.title}>
          {confirm.description && <div className="text-sm text-muted">{confirm.description}</div>}
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Batal
            </Button>
            <Button variant={confirm.danger ? "danger" : "primary"} onClick={run} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {confirm.confirmLabel ?? "Ya, lanjutkan"}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
