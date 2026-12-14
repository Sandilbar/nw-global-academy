import { requireStaff } from "@/lib/auth/session";
import { Card, PageHeader } from "@/components/ui/primitives";
import { getAcademicOptions } from "../_lib/scope";
import { NewStudentForm } from "./form";

export const metadata = { title: "Tambah siswa" };

export default async function NewStudent() {
  await requireStaff("students.manage");
  const opts = await getAcademicOptions();
  return (
    <>
      <PageHeader title="Tambah siswa" breadcrumb={[{ label: "Siswa", href: "/admin/students" }, { label: "Baru" }]} description="ID Siswa dibuat otomatis. Akun siswa aktif setelah siswa memakai token aktivasi." />
      <Card className="p-6"><NewStudentForm {...opts} /></Card>
    </>
  );
}
