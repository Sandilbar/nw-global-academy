/** Class names for native form controls used outside <Input>/<Select> (filter bars, inline editors).
 *  Kept in a plain module so Server Components can import the strings. */
export const fieldCls =
  "block w-full rounded-lg border border-line-strong bg-white px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-muted/70 transition focus:border-royal-600 focus:ring-3 focus:ring-royal-600/15 focus:outline-none disabled:bg-paper disabled:text-muted aria-[invalid=true]:border-danger-600";

export const filterFieldCls =
  "h-10 rounded-lg border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-muted/70 transition focus:border-royal-600 focus:ring-3 focus:ring-royal-600/15 focus:outline-none";

export const labelCls = "mb-1.5 block text-sm font-medium text-navy-800";

export const iconBtnCls =
  "inline-grid size-8 shrink-0 place-items-center rounded-lg text-navy-800 transition hover:bg-sky-50 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-royal-600";
