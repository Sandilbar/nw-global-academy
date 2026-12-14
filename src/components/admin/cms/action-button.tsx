"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Small button that runs a bound Server Action (returns ActionState) without confirmation —
 * for reversible actions such as toggles and up/down reordering. Toasts errors, refreshes on success.
 */
export function ActionButton({
  action,
  children,
  title,
  variant = "ghost",
  size = "sm",
  className,
  disabled,
  quiet = false,
  iconOnly = false,
}: {
  action: () => Promise<ActionState>;
  children: React.ReactNode;
  title?: string;
  variant?: "primary" | "accent" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
  /** do not toast the success message */
  quiet?: boolean;
  /** square icon button */
  iconOnly?: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant={variant}
      size={size}
      title={title}
      aria-label={iconOnly ? title : undefined}
      disabled={pending || disabled}
      className={cn(iconOnly && "w-9 px-0", className)}
      onClick={() =>
        start(async () => {
          const r = await action();
          if (!r.ok) toast.error(r.message ?? "Gagal.");
          else {
            if (!quiet && r.message) toast.success(r.message);
            router.refresh();
          }
        })
      }
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {!(pending && iconOnly) && children}
    </Button>
  );
}
