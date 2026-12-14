"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // fallback for plain-http LAN setups
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  if (!ok) throw new Error("copy failed");
}

export function CopyButton({ value, label = "Salin", className, compact }: { value: string; label?: string; className?: string; compact?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await copyText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast.error("Gagal menyalin. Silakan salin secara manual.");
        }
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white text-sm font-medium text-navy-800 transition hover:border-navy-800 hover:bg-sky-50",
        compact ? "size-8 justify-center" : "h-8 px-3",
        className,
      )}
      aria-label={compact ? label : undefined}
      title={label}
    >
      {done ? <Check className="size-4 text-success-600" /> : <Copy className="size-4" />}
      {!compact && (done ? "Tersalin" : label)}
    </button>
  );
}
