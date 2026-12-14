"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Bell, BookOpen, CalendarDays, ClipboardCheck, FileText, Home, LogOut, Menu, User, X } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { logoutAction } from "@/lib/auth/actions";

const NAV = [
  { href: "/student/dashboard", label: "Dashboard", icon: Home },
  { href: "/student/courses", label: "Kursus", icon: BookOpen },
  { href: "/student/assignments", label: "Tugas", icon: FileText },
  { href: "/student/assessments", label: "Quiz & Ujian", icon: ClipboardCheck },
  { href: "/student/progress", label: "Progres & Nilai", icon: BarChart3 },
  { href: "/student/schedule", label: "Jadwal", icon: CalendarDays },
  { href: "/student/announcements", label: "Pengumuman", icon: Bell },
  { href: "/student/profile", label: "Profil", icon: User },
];
const MOBILE = [NAV[0], NAV[1], NAV[2], NAV[3]];

export function StudentShell({ name, code, photo, children }: { name: string; code: string; photo: string | null; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (h: string) => path === h || path.startsWith(h + "/") || (h === "/student/courses" && path.startsWith("/student/lessons"));
  const links = (
    <nav className="grid gap-1 p-3" aria-label="Navigasi portal">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={isActive(href) ? "page" : undefined} className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition", isActive(href) ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white")}>
          <Icon className={cn("size-[1.15rem]", isActive(href) && "text-gold-300")} />
          {label}
        </Link>
      ))}
    </nav>
  );
  const side = (
    <div className="flex h-full flex-col bg-navy-900">
      <Link href="/" className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/brand/logo.jpg" alt="" className="size-9 rounded-full bg-white" />
        <span className="leading-tight"><span className="block font-display text-sm font-bold text-white">NW Global</span><span className="text-[0.65rem] tracking-[0.2em] text-gold-300 uppercase">Student Portal</span></span>
      </Link>
      <div className="flex-1 overflow-y-auto">{links}</div>
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="size-10 rounded-full object-cover" />
          ) : (
            <span className="grid size-10 place-items-center rounded-full bg-gold-500 text-sm font-bold text-navy-950">{initials(name)}</span>
          )}
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{name}</p><p className="text-xs text-white/50">{code}</p></div>
          <form action={logoutAction}>
            <button className="grid size-10 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Keluar"><LogOut className="size-4" /></button>
          </form>
        </div>
      </div>
    </div>
  );
  return (
    <div className="min-h-dvh bg-paper lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{side}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-full" aria-label="Buka menu"><Menu className="size-5" /></button>
        <span className="font-display text-sm font-bold text-navy-900">Student Portal</span>
        <Link href="/student/announcements" className="grid size-11 place-items-center rounded-full" aria-label="Pengumuman"><Bell className="size-5" /></Link>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72">{side}</div>
          <button onClick={() => setOpen(false)} className="absolute top-3 left-74 grid size-10 place-items-center rounded-full bg-white" aria-label="Tutup menu"><X className="size-5" /></button>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:py-10">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Navigasi cepat">
        {MOBILE.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={cn("flex min-h-15 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium", isActive(href) ? "text-navy-900" : "text-muted")}>
            <Icon className={cn("size-5", isActive(href) && "text-royal-600")} />{label.split(" ")[0]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
