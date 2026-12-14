import { requireStaff } from "@/lib/auth/session";
import { changeOwnPasswordAction } from "@/lib/auth/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardHeader, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Akun Saya" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ change?: string }> }) {
  const user = await requireStaff();
  const { change } = await searchParams;
  return (
    <div className="max-w-2xl">
      <PageHeader title="Akun Saya" description={`${user.name} · ${user.email ?? ""}`} />
      {(change || user.mustChangePassword) && (
        <div className="mb-4 rounded-lg border border-warning-600/30 bg-warning-50 p-4 text-sm text-warning-600">Demi keamanan, silakan ganti password Anda sekarang.</div>
      )}
      <Card>
        <CardHeader title="Ganti password" description="Minimal 8 karakter, mengandung huruf dan angka. Sesi di perangkat lain akan dikeluarkan." />
        <ActionForm action={changeOwnPasswordAction} resetOnSuccess className="grid gap-4 p-5">
          <Input name="currentPassword" type="password" label="Password saat ini" autoComplete="current-password" required />
          <Input name="newPassword" type="password" label="Password baru" autoComplete="new-password" required />
          <Input name="confirmPassword" type="password" label="Ulangi password baru" autoComplete="new-password" required />
          <div>
            <SubmitButton pendingText="Menyimpan…">Simpan password</SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
