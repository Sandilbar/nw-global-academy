import { getSettings, whatsappLink } from "@/lib/settings";
import { getNavigation, getSiteBarAnnouncement, listPublishedPrograms } from "@/components/public/queries";
import { AnnouncementBar, SiteHeader } from "@/components/public/site-header";
import { SiteFooter, WhatsAppFloat } from "@/components/public/site-footer";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [s, nav, bar, programs] = await Promise.all([getSettings(), getNavigation(), getSiteBarAnnouncement(), listPublishedPrograms()]);
  const wa = whatsappLink(s);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-full bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Lewati ke konten</a>
      {bar && <AnnouncementBar id={bar.id + bar.updatedAt.getTime()} title={bar.title} linkLabel={bar.linkLabel} linkUrl={bar.linkUrl} />}
      <SiteHeader nav={nav.header} logoUrl={s.logoUrl} siteName={s.siteName} enrollHref={wa} />
      <main id="main">{children}</main>
      <SiteFooter s={s} explore={nav.explore} programs={programs.map((p) => ({ slug: p.slug, name: p.name }))} />
      <WhatsAppFloat href={wa} />
    </>
  );
}
