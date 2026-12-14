"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./queries";

export function SiteHeader({ nav, logoUrl, siteName, enrollHref }: { nav: NavItem[]; logoUrl: string; siteName: string; enrollHref: string }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  const [prevPath, setPrevPath] = useState(path);
  if (prevPath !== path) {
    setPrevPath(path);
    setOpen(false);
  }
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open]);
  const active = (href: string) => (href === "/" ? path === "/" : !href.includes("#") && path.startsWith(href));
  const linkProps = (i: NavItem) => (i.openInNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {});
  return (
    <header className={cn("sticky top-0 z-40 border-b transition-all duration-300", scrolled ? "border-line bg-white/92 shadow-[0_8px_30px_-18px_rgb(11_25_48/0.35)] backdrop-blur-md" : "border-transparent bg-paper")}>
      <div className="mx-auto flex h-18 w-full max-w-7xl items-center gap-6 px-5 sm:px-8 lg:px-10">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label={`${siteName} — beranda`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="" width={44} height={44} className="size-11 rounded-full bg-white ring-1 ring-line" />
          <span className="leading-none">
            <span className="block font-display text-[0.95rem] font-bold tracking-tight text-navy-900">NW Global English</span>
            <span className="mt-1 block text-[0.62rem] font-semibold tracking-[0.24em] text-gold-600 uppercase">Academy</span>
          </span>
        </Link>
        <nav aria-label="Navigasi utama" className="hidden flex-1 justify-center xl:flex">
          <ul className="flex items-center gap-0.5">
            {nav.map((i) => (
              <li key={i.id}>
                <Link href={i.href} {...linkProps(i)} aria-current={active(i.href) ? "page" : undefined} className={cn("relative rounded-full px-3 py-2 text-[0.9rem] font-medium whitespace-nowrap text-navy-800/80 transition hover:text-navy-900", active(i.href) && "text-navy-900 after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-gold-500")}>
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto hidden items-center gap-2 sm:flex">
          <Link href="/student/login" className="inline-flex h-10 items-center rounded-full border border-line-strong bg-white px-4 text-sm font-semibold whitespace-nowrap text-navy-800 transition hover:border-navy-800">Portal Siswa</Link>
          <a href={enrollHref} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full bg-navy-900 px-5 text-sm font-semibold whitespace-nowrap text-white shadow-soft transition hover:bg-navy-800">Daftar Sekarang</a>
        </div>
        <button onClick={() => setOpen(true)} className="ml-auto grid size-11 place-items-center rounded-full text-navy-900 hover:bg-sky-50 sm:ml-0 xl:hidden" aria-label="Buka menu" aria-expanded={open}>
          <Menu className="size-6" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-navy-950/55 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col bg-white shadow-lift">
            <div className="flex h-18 items-center justify-between border-b border-line px-5">
              <span className="font-display font-bold text-navy-900">Menu</span>
              <button onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-sky-50" aria-label="Tutup menu" autoFocus>
                <X className="size-6" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigasi seluler">
              {nav.map((i) => (
                <Link key={i.id} href={i.href} {...linkProps(i)} className={cn("flex min-h-12 items-center rounded-xl px-4 font-display text-lg font-semibold text-navy-900 hover:bg-sky-50", active(i.href) && "bg-sky-50")}>
                  {i.label}
                </Link>
              ))}
            </nav>
            <div className="grid gap-2 border-t border-line p-5">
              <Link href="/student/login" className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong font-semibold text-navy-800">Portal Siswa</Link>
              <a href={enrollHref} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center rounded-full bg-navy-900 font-semibold text-white">Daftar / Konsultasi</a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

const noopSubscribe = () => () => {};

export function AnnouncementBar({ id, title, linkLabel, linkUrl }: { id: string; title: string; linkLabel: string | null; linkUrl: string | null }) {
  const [dismissed, setHidden] = useState(false);
  const stored = useSyncExternalStore(noopSubscribe, () => sessionStorage.getItem("nwg-bar") === id, () => false);
  const hidden = dismissed || stored;
  if (hidden) return null;
  return (
    <div className="relative bg-navy-900 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-12 py-2.5 text-center text-sm">
        <span className="size-1.5 shrink-0 rounded-full bg-gold-500" aria-hidden />
        <p>
          <span className="font-medium">{title}</span>
          {linkUrl && (
            <a href={linkUrl} className="ml-2 font-semibold text-gold-300 underline-offset-4 hover:underline" {...(/^https?:/.test(linkUrl) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {linkLabel || "Selengkapnya"} →
            </a>
          )}
        </p>
        <button onClick={() => (sessionStorage.setItem("nwg-bar", id), setHidden(true))} className="absolute right-2 grid size-9 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white" aria-label="Tutup pengumuman">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
