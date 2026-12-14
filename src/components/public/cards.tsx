import Link from "next/link";
import { ArrowUpRight, BookOpen, CalendarDays, Clock } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { TutorCertification, TutorEducation, SocialLink } from "@/db/schema";
import { CmsImage } from "./cms-image";
import { socialIcon } from "./brand-icons";
import type { ArticleCardData, Program, PublicTutor } from "./queries";

export function ProgramCard({ p, index }: { p: Program; index: number }) {
  return (
    <Link href={`/programs/${p.slug}`} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[4/3] overflow-hidden bg-sky-50">
        {p.imageUrl && <CmsImage src={p.imageUrl} alt={p.name} fill sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />}
        <span className="absolute top-4 left-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-navy-800">{p.category}</span>
        <span className="absolute right-4 bottom-3 font-display text-5xl font-extrabold text-white/90 drop-shadow">{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-display text-xl font-bold text-navy-900">{p.name}</h3>
        {p.tagline && <p className="mt-1 text-sm font-medium text-gold-600 italic">{p.tagline}</p>}
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted">{p.shortDescription}</p>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><Clock className="size-3.5" />{p.duration}</span>
          <ArrowUpRight className="size-5 text-navy-800 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>
    </Link>
  );
}

export function ArticleCard({ a, base }: { a: ArticleCardData; base: "/resources" | "/news" }) {
  return (
    <article className="group flex flex-col">
      <Link href={`${base}/${a.slug}`} className="relative block aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 to-navy-900">
        {a.thumbnailUrl ? (
          <CmsImage src={a.thumbnailUrl} alt="" fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
        ) : (
          <span className="absolute inset-0 flex flex-col justify-between bg-[radial-gradient(120%_80%_at_100%_0%,rgb(212_166_74/0.28),transparent_60%)] p-6 text-white">
            <BookOpen className="size-8 text-gold-300" aria-hidden />
            <span className="font-display text-2xl font-bold">{a.categoryName ?? "NW Global"}</span>
          </span>
        )}
      </Link>
      <div className="mt-5 flex items-center gap-3 text-xs text-muted">
        {a.categoryName && <span className="font-semibold tracking-wider text-gold-600 uppercase">{a.categoryName}</span>}
        <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />{formatDate(a.publishedAt ?? a.createdAt)}</span>
      </div>
      <h3 className="mt-2 font-display text-xl leading-snug font-bold text-navy-900">
        <Link href={`${base}/${a.slug}`} className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">{a.title}</Link>
      </h3>
      {a.excerpt && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{a.excerpt}</p>}
    </article>
  );
}

export function TutorCard({ t }: { t: PublicTutor }) {
  const edu = (t.education ?? []) as TutorEducation[];
  const certs = ((t.certifications ?? []) as TutorCertification[]).filter((c) => c.verified);
  const socials = (t.socialLinks ?? []) as SocialLink[];
  return (
    <article className="grid overflow-hidden rounded-3xl border border-line bg-white sm:grid-cols-[0.9fr_1.1fr]">
      <div className="relative aspect-[4/5] bg-sky-50 sm:aspect-auto sm:min-h-[22rem]">
        {t.photoUrl && <CmsImage src={t.photoUrl} alt={`${t.honorific ?? ""} ${t.name}`.trim()} fill sizes="(min-width:640px) 22vw, 100vw" className="object-cover object-top" />}
      </div>
      <div className="flex flex-col p-7">
        <p className="text-xs font-semibold tracking-[0.2em] text-gold-600 uppercase">{t.honorific}</p>
        <h3 className="mt-1 font-display text-2xl font-bold text-navy-900">{t.name}</h3>
        {t.headline && <p className="mt-1 text-sm text-muted">{t.headline}</p>}
        <dl className="mt-6 space-y-4 text-sm">
          {edu.map((e, i) => (
            <div key={i}>
              <dt className="text-xs tracking-wider text-muted uppercase">{e.degree}</dt>
              <dd className="font-medium text-navy-900">{e.institution}{e.country ? `, ${e.country}` : ""}</dd>
            </div>
          ))}
        </dl>
        {(certs.length > 0 || t.achievements.length > 0) && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {certs.map((c) => <li key={c.name} className="rounded-full bg-navy-900 px-3 py-1 text-xs font-semibold text-white">{c.name} {c.score}</li>)}
            {t.achievements.map((a) => <li key={a} className="rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-gold-600">{a}</li>)}
          </ul>
        )}
        {socials.length > 0 && (
          <div className="mt-auto flex gap-3 pt-6">
            {socials.map((s) => {
              const Icon = socialIcon(s.platform);
              return (
                <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-navy-800 hover:text-royal-600">
                  {Icon && <Icon className="size-4" />}{s.label ?? s.platform}
                </a>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}
