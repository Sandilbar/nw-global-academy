/** Shared class names for the academic admin area (plain strings — safe to import from server AND client modules). */
export const fieldBase =
  "block w-full rounded-lg border border-line-strong bg-white text-ink placeholder:text-muted/70 shadow-[inset_0_1px_1px_rgb(11_25_48/0.03)] transition focus:border-royal-600 focus:ring-3 focus:ring-royal-600/15 focus:outline-none disabled:bg-paper disabled:text-muted";

/** Full-size form control (matches the UI kit's inputs). */
export const fieldClass = `${fieldBase} px-3.5 py-2.5 text-[0.95rem]`;

/** Compact control for filter bars. */
export const compactFieldClass = `${fieldBase} h-10 px-3 text-sm`;

export const labelClass = "mb-1.5 block text-sm font-medium text-navy-800";
