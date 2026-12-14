import Link from "next/link";
import { AuthShell } from "../_components/auth-shell";
import { ActivateFlow } from "./activate-flow";

export const metadata = { title: "Aktivasi Akun Siswa", robots: { index: false } };

export default function Activate() {
  return (
    <AuthShell title="Aktivasi akun" subtitle="Masukkan token yang diberikan admin. Token hanya bisa dipakai satu kali.">
      <ActivateFlow />
      <p className="mt-8 text-sm text-muted">Sudah punya akun? <Link href="/student/login" className="font-semibold text-royal-600 hover:underline">Masuk</Link></p>
    </AuthShell>
  );
}
