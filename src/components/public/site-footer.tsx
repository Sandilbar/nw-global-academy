import Link from "next/link";
import { Mail, MapPin, Phone, Clock } from "lucide-react";
import { whatsappLink, type SiteSettings } from "@/lib/settings";
import { socialIcon, WhatsAppIcon } from "./brand-icons";
import { socialLinks } from "./seo";
import type { NavItem } from "./queries";

export function SiteFooter({ s, explore, programs }: { s: SiteSettings; explore: NavItem[]; programs: { slug: string; name: string }[] }) {
  const socials = socialLinks(s);
  const h = "text-[0.7rem] font-semibold tracking-[0.2em] text-gold-300 uppercase";
  const a = "text-white/70 transition hover:text-white";
  return (
    <footer className="bg-navy-950 text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-2 lg:grid-cols-12 lg:px-10">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.logoUrl} alt="" width={48} height={48} className="size-12 rounded-full bg-white" />
            <p className="font-display text-lg font-bold">{s.siteName}</p>
          </div>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/65">{s.footerAbout}</p>
          {socials.length > 0 && (
            <ul className="mt-6 flex gap-2">
              {socials.map((x) => {
                const Icon = socialIcon(x.platform);
                return (
                  <li key={x.platform}>
                    <a href={x.url} target="_blank" rel="noopener noreferrer" aria-label={x.label} className="grid size-10 place-items-center rounded-full border border-white/15 text-white/80 hover:border-gold-500 hover:text-gold-300">
                      {Icon ? <Icon className="size-4" /> : x.label[0]}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="lg:col-span-2">
          <p className={h}>Jelajahi</p>
          <ul className="mt-5 space-y-3 text-sm">{explore.map((i) => <li key={i.id}><Link className={a} href={i.href}>{i.label}</Link></li>)}</ul>
        </div>
        <div className="lg:col-span-3">
          <p className={h}>Program</p>
          <ul className="mt-5 space-y-3 text-sm">{programs.map((p) => <li key={p.slug}><Link className={a} href={`/programs/${p.slug}`}>{p.name}</Link></li>)}</ul>
        </div>
        <div className="lg:col-span-3">
          <p className={h}>Kontak</p>
          <ul className="mt-5 space-y-4 text-sm text-white/70">
            {s.address && <li className="flex gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-gold-500" />{s.address}</li>}
            {s.whatsappNumber && <li><a className={`flex gap-3 ${a}`} href={whatsappLink(s)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="mt-0.5 size-4 shrink-0 text-gold-500" />{s.whatsappDisplay}</a></li>}
            {s.phone && <li><a className={`flex gap-3 ${a}`} href={`tel:${s.phone.replace(/\s/g, "")}`}><Phone className="mt-0.5 size-4 shrink-0 text-gold-500" />{s.phone}</a></li>}
            {s.email && <li><a className={`flex gap-3 ${a}`} href={`mailto:${s.email}`}><Mail className="mt-0.5 size-4 shrink-0 text-gold-500" />{s.email}</a></li>}
            {s.operatingHours && <li className="flex gap-3"><Clock className="mt-0.5 size-4 shrink-0 text-gold-500" />{s.operatingHours}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-white/45 sm:px-8 lg:px-10">
          <p>© {new Date().getFullYear()} {s.copyrightText}</p>
          <p className="tracking-[0.2em] uppercase">{s.tagline}</p>
        </div>
      </div>
    </footer>
  );
}

export function WhatsAppFloat({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat WhatsApp" className="fixed right-4 bottom-[max(5rem,env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lift transition hover:scale-105 sm:right-6 sm:bottom-20">
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
