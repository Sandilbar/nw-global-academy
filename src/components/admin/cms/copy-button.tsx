"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Copies `text` to the clipboard. Relative paths (/media/…) are copied as absolute URLs when `absolute`. */
export function CopyButton({
  text,
  label = "Salin URL",
  absolute = false,
  className,
  iconOnly = false,
  variant = "secondary",
}: {
  text: string;
  label?: string;
  absolute?: boolean;
  className?: string;
  iconOnly?: boolean;
  variant?: "secondary" | "ghost";
}) {
  const [done, setDone] = useState(false);
  async function copy() {
    const value = absolute && text.startsWith("/") ? `${window.location.origin}${text}` : text;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // fallback for non-secure contexts
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    toast.success("Disalin ke clipboard.");
    setTimeout(() => setDone(false), 1500);
  }
  return (
    <Button
      variant={variant}
      size="sm"
      onClick={copy}
      title={label}
      aria-label={label}
      className={cn(iconOnly && "w-9 px-0", className)}
    >
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {!iconOnly && label}
    </Button>
  );
}
