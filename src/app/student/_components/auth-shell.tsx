import Link from "next/link";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/brand/hero-tutor.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-900/70 to-navy-900/30" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brand/logo.jpg" alt="" className="size-12 rounded-full bg-white" />
            <span className="font-display text-lg font-bold">NW Global English Academy</span>
          </Link>
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] text-gold-300 uppercase">Student Portal</p>
            <h1 className="mt-4 max-w-md font-display text-4xl leading-tight font-bold">Materi, tugas, quiz, dan progres belajarmu — semuanya di sini.</h1>
          </div>
          <p className="text-sm text-white/50">Learn English. Expand Your World.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center gap-3 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brand/logo.jpg" alt="" className="size-11 rounded-full ring-1 ring-line" />
            <span className="font-display font-bold text-navy-900">NW Global English Academy</span>
          </Link>
          <h2 className="font-display text-3xl font-bold text-navy-900">{title}</h2>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
