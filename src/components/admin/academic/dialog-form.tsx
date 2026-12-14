"use client";
import { useState } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";

/**
 * A trigger button that opens a modal containing an <ActionForm>. Closes (and refreshes the page)
 * when the Server Action returns ok. Fields are passed as children (they may be server-rendered).
 */
export function DialogForm({
  action,
  title,
  description,
  triggerLabel,
  triggerIcon,
  triggerAriaLabel,
  triggerVariant = "primary",
  triggerSize = "sm",
  triggerClassName,
  submitLabel = "Simpan",
  size = "md",
  children,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  title: string;
  description?: React.ReactNode;
  triggerLabel?: React.ReactNode;
  triggerIcon?: React.ReactNode;
  triggerAriaLabel?: string;
  triggerVariant?: "primary" | "accent" | "secondary" | "ghost" | "danger";
  triggerSize?: "sm" | "md";
  triggerClassName?: string;
  submitLabel?: string;
  size?: "sm" | "md" | "lg" | "xl";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={triggerVariant} size={triggerSize} className={triggerClassName} onClick={() => setOpen(true)} aria-label={triggerAriaLabel} title={triggerAriaLabel}>
        {triggerIcon}
        {triggerLabel}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} size={size}>
        {description && <div className="-mt-1 mb-4 text-sm text-muted">{description}</div>}
        <ActionForm action={action} onSuccess={() => setOpen(false)} className="grid gap-4">
          {children}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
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
