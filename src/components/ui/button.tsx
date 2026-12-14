import Link from "next/link";
import { cn } from "@/lib/utils";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger" | "light";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal-600 active:translate-y-px";
const variants: Record<Variant, string> = {
  primary: "bg-navy-800 text-white shadow-soft hover:bg-navy-900",
  accent: "bg-gold-500 text-navy-900 shadow-soft hover:bg-gold-300",
  secondary: "border border-line-strong bg-white text-navy-800 hover:border-navy-800 hover:bg-sky-50",
  ghost: "text-navy-800 hover:bg-sky-50",
  danger: "bg-danger-600 text-white hover:bg-danger-600/90",
  light: "bg-white text-navy-900 shadow-soft hover:bg-gold-100",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  href,
  external,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: Size; href: string; external?: boolean }) {
  const cls = buttonClass(variant, size, className);
  if (external || /^https?:|^mailto:|^tel:/.test(href)) {
    return <a href={href} className={cls} target="_blank" rel="noopener noreferrer" {...props} />;
  }
  return <Link href={href} className={cls} {...props} />;
}
