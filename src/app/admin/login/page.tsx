import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { adminLoginAction } from "@/lib/auth/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Login Admin", robots: { index: false, follow: false } };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  if (user?.kind === "staff") redirect("/admin/dashboard");
  const { next } = await searchParams;
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgb(49_95_202/0.35),transparent_55%),radial-gradient(circle_at_80%_90%,rgb(216_170_85/0.25),transparent_50%)]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brand/logo.jpg" alt="" className="size-12 rounded-full bg-white" />
            <span className="font-display text-lg font-bold">NW Global English Academy</span>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] text-gold-300 uppercase">Admin · CMS · LMS</p>
            <h1 className="mt-4 max-w-md text-4xl leading-tight font-bold">Kelola website, siswa, dan pembelajaran dari satu tempat.</h1>
          </div>
          <p className="text-sm text-white/50">Akses terbatas untuk staf NW Global English Academy.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-navy-900">Masuk ke Admin</h2>
          <p className="mt-1 text-sm text-muted">Gunakan akun staf yang diberikan Super Admin.</p>
          <ActionForm action={adminLoginAction} className="mt-8 grid gap-4">
            <input type="hidden" name="next" value={next ?? ""} />
            <Input name="email" type="email" label="Email" autoComplete="username" required autoFocus />
            <Input name="password" type="password" label="Password" autoComplete="current-password" required />
            <SubmitButton size="lg" className="mt-2 w-full" pendingText="Memeriksa…">
              Masuk
            </SubmitButton>
          </ActionForm>
          <p className="mt-6 text-center text-sm text-muted">
            Siswa? <a className="font-medium text-royal-600 hover:underline" href="/student/login">Masuk ke Student Portal</a>
          </p>
        </div>
      </div>
    </div>
  );
}
