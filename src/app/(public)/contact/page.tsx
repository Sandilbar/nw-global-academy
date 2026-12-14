import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getSettings, whatsappLink } from "@/lib/settings";
import { getPageData, listPublishedPrograms } from "@/components/public/queries";
import { PageIntro } from "@/components/public/sections";
import { Container } from "@/components/public/ui";
import { WhatsAppIcon, InstagramIcon } from "@/components/public/brand-icons";
import { buildMetadata } from "@/components/public/seo";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { sendContactMessage } from "./actions";

export async function generateMetadata() {
  const { page } = await getPageData("contact");
  return buildMetadata({ title: page?.seoTitle || "Kontak", description: page?.seoDescription, path: "/contact" });
}

export default async function Contact() {
  const [{ sections }, s, progs] = await Promise.all([getPageData("contact"), getSettings(), listPublishedPrograms()]);
  const intro = sections.find((x) => x.type === "page_intro");
  const map = s.mapsEmbedUrl && /^https:\/\/(www\.)?google\.com\/maps\//.test(s.mapsEmbedUrl) ? s.mapsEmbedUrl : null;
  const items = [
    s.address && { icon: MapPin, label: "Alamat", value: s.address, href: s.mapsLinkUrl || undefined },
    s.whatsappNumber && { icon: WhatsAppIcon, label: "WhatsApp", value: s.whatsappDisplay, href: whatsappLink(s) },
    s.phone && { icon: Phone, label: "Telepon", value: s.phone, href: `tel:${s.phone.replace(/\s/g, "")}` },
    s.email && { icon: Mail, label: "Email", value: s.email, href: `mailto:${s.email}` },
    s.instagramUrl && { icon: InstagramIcon, label: "Instagram", value: s.instagramUrl.replace(/^https?:\/\/(www\.)?instagram\.com\//, "@").replace(/\/$/, ""), href: s.instagramUrl },
    s.operatingHours && { icon: Clock, label: "Jam operasional", value: s.operatingHours },
  ].filter(Boolean) as { icon: React.ComponentType<{ className?: string }>; label: string; value: string; href?: string }[];
  return (
    <>
      <PageIntro eyebrow={intro?.eyebrow ?? "Contact"} title={intro?.title ?? "Hubungi kami"} subtitle={intro?.subtitle} />
      <Container className="grid gap-12 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:py-20">
        <div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {items.map(({ icon: Icon, label, value, href }) => (
              <li key={label} className="flex gap-4 rounded-2xl border border-line bg-white p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-navy-900 text-gold-300"><Icon className="size-5" /></span>
                <div className="min-w-0">
                  <p className="text-xs tracking-wider text-muted uppercase">{label}</p>
                  {href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="mt-0.5 block font-medium break-words text-navy-900 hover:text-royal-600">{value}</a> : <p className="mt-0.5 font-medium text-navy-900">{value}</p>}
                </div>
              </li>
            ))}
          </ul>
          {map && <iframe src={map} title="Peta lokasi" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="mt-6 aspect-[4/3] w-full rounded-2xl border border-line" />}
        </div>
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-10">
          <h2 className="font-display text-2xl font-bold text-navy-900">Kirim pertanyaan</h2>
          <p className="mt-1 text-sm text-muted">Kami akan membalas melalui email atau WhatsApp.</p>
          <ActionForm action={sendContactMessage} resetOnSuccess className="mt-8 grid gap-5 sm:grid-cols-2">
            <Input name="name" label="Nama lengkap" required className="sm:col-span-2" autoComplete="name" />
            <Input name="email" type="email" label="Email" autoComplete="email" />
            <Input name="phone" label="No. WhatsApp" autoComplete="tel" inputMode="tel" />
            <Select name="programInterest" label="Program yang diminati" placeholder="Pilih program (opsional)" options={progs.map((p) => ({ value: p.name, label: p.name }))} className="sm:col-span-2" />
            <Textarea name="message" label="Pesan" required rows={5} className="sm:col-span-2" />
            <div className="hidden" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            <div className="sm:col-span-2"><SubmitButton size="lg" pendingText="Mengirim…">Kirim pesan</SubmitButton></div>
          </ActionForm>
        </div>
      </Container>
    </>
  );
}
