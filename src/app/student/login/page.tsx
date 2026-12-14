import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { studentLoginAction } from "../_actions/auth";
import { AuthShell } from "../_components/auth-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Login Siswa", robots: { index: false } };

export default async function StudentLogin() {
  const u = await getCurrentUser();
  if (u?.kind === "student") redirect("/student/dashboard");
  return (
    <AuthShell title="Masuk ke Student Portal" subtitle="Gunakan ID Siswa atau email beserta password yang kamu buat saat aktivasi.">
      <ActionForm action={studentLoginAction} className="grid gap-4">
        <Input name="identifier" label="ID Siswa atau email" autoComplete="username" required autoFocus />
        <Input name="password" type="password" label="Password" autoComplete="current-password" required />
        <SubmitButton size="lg" className="mt-2 w-full" pendingText="Memeriksa…">Masuk</SubmitButton>
      </ActionForm>
      <div className="mt-8 rounded-2xl border border-line bg-sky-50/60 p-5 text-sm">
        <p className="font-semibold text-navy-900">Baru pertama kali?</p>
        <p className="mt-1 text-muted">Aktifkan akunmu dengan token dari admin NW Global.</p>
        <Link href="/student/activate" className="mt-3 inline-block font-semibold text-royal-600 hover:underline">Aktivasi akun →</Link>
      </div>
      <p className="mt-6 text-sm text-muted">Lupa password? Hubungi admin NW Global untuk reset akun.</p>
    </AuthShell>
  );
}
