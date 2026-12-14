import { ShieldAlert } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/primitives";

export default function Forbidden() {
  return (
    <Card>
      <EmptyState
        icon={<ShieldAlert className="size-5" />}
        title="Akses ditolak"
        description="Akun Anda tidak memiliki izin untuk membuka halaman ini. Hubungi Super Admin bila Anda memerlukan akses."
        action={<ButtonLink href="/admin/dashboard">Kembali ke dashboard</ButtonLink>}
      />
    </Card>
  );
}
