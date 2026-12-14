"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Icons from "lucide-react";
import { LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/primitives";
import { ADMIN_NAV } from "./nav";

type Props = {
  user: { name: string; email: string | null; roleNames: string[]; permissions: string[] };
  unread: number;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
};

export function AdminShell({ user, unread, logoutAction, children }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }
  const perms = new Set(user.permissions);
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => perms.has(i.perm)) })).filter((g) => g.items.length);

  const sidebar = (
    <nav className="flex h-full flex-col" aria-label="Navigasi admin">
      <Link href="/admin/dashboard" className="flex items-center gap-3 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/brand/logo.jpg" alt="" className="size-10 rounded-full bg-white" />
        <div className="leading-tight">
          <p className="font-display text-sm font-bold text-white">NW Global English</p>
          <p className="text-xs text-gold-300">Admin & LMS</p>
        </div>
      </Link>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="mb-1.5 px-3 text-[0.68rem] font-semibold tracking-[0.12em] text-white/40 uppercase">{g.label}</p>
            <ul className="space-y-0.5">
              {g.items.map((i) => {
                const Icon = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[i.icon] ?? Icons.Circle;
                const active = pathname === i.href || pathname.startsWith(i.href + "/");
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 transition hover:bg-white/8 hover:text-white",
                        active && "bg-white/12 font-medium text-white shadow-[inset_3px_0_0_var(--color-gold-500)]",
                      )}
                    >
                      <Icon className="size-4.5 shrink-0" />
                      {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 p-3">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/8 hover:text-white">
          <Icons.ExternalLink className="size-4.5" /> Lihat website
        </Link>
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh bg-paper lg:pl-68">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-68 bg-navy-900 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[min(18rem,85vw)] animate-[fade-up_.2s_ease] bg-navy-900 shadow-lift">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-3 rounded-full p-2 text-white/70 hover:bg-white/10" aria-label="Tutup menu">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
        <button onClick={() => setOpen(true)} className="-ml-1 rounded-lg p-2 text-navy-800 hover:bg-sky-50 lg:hidden" aria-label="Buka menu">
          <Menu className="size-5" />
        </button>
        <div className="flex-1" />
        <Link href="/admin/inquiries" className="relative rounded-full p-2 text-navy-800 hover:bg-sky-50" aria-label={`Notifikasi (${unread})`}>
          <Icons.Bell className="size-5" />
          {unread > 0 && <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-danger-600 px-1 text-[0.65rem] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
        </Link>
        <Link href="/admin/account" className="flex items-center gap-2.5 rounded-full py-1 pr-3 pl-1 hover:bg-sky-50">
          <Avatar name={user.name} size={34} />
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-sm font-medium text-navy-900">{user.name}</span>
            <span className="block text-xs text-muted">{user.roleNames.join(", ") || "Staff"}</span>
          </span>
        </Link>
        <form action={logoutAction}>
          <button type="submit" className="rounded-full p-2 text-muted hover:bg-danger-50 hover:text-danger-600" aria-label="Keluar" title="Keluar">
            <LogOut className="size-5" />
          </button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
    </div>
  );
}
