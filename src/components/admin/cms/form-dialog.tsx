"use client";
import { useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

/** Button that opens a dialog containing an ActionForm; the dialog closes after a successful submit. */
export function FormDialog({
  trigger,
  triggerVariant = "secondary",
  triggerSize = "sm",
  triggerTitle,
  triggerClassName,
  title,
  description,
  action,
  children,
  submitLabel = "Simpan",
  size = "md",
}: {
  trigger: React.ReactNode;
  triggerVariant?: "primary" | "accent" | "secondary" | "ghost" | "danger";
  triggerSize?: "sm" | "md";
  triggerTitle?: string;
  triggerClassName?: string;
  title: string;
  description?: React.ReactNode;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  return (
    <>
      <Button
        variant={triggerVariant}
        size={triggerSize}
        title={triggerTitle}
        aria-label={triggerTitle}
        className={cn(triggerClassName)}
        onClick={() => {
          setRound((r) => r + 1);
          setOpen(true);
        }}
      >
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} size={size}>
        {description && <div className="-mt-2 mb-4 text-sm text-muted">{description}</div>}
        <ActionForm key={round} action={action} onSuccess={() => setOpen(false)} className="grid gap-4">
          {children}
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <SubmitButton pendingText="Menyimpan…">{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      </Dialog>
    </>
  );
}
