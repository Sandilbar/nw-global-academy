import { asc } from "drizzle-orm";
import { db } from "@/db";
import { tutors } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { Card, PageHeader } from "@/components/ui/primitives";
import { getAcademicOptions } from "../../students/_lib/scope";
import { saveClassAction } from "../actions";
import { ClassForm } from "../class-form";

export default async function NewClass() {
  await requireStaff("academics.manage");
  const [o, t, s] = await Promise.all([getAcademicOptions(), db.select({ id: tutors.id, name: tutors.name, status: tutors.status }).from(tutors).orderBy(asc(tutors.name)), getSettings()]);
  return (
    <>
      <PageHeader title="Tambah kelas" breadcrumb={[{ label: "Kelas", href: "/admin/classes" }, { label: "Baru" }]} />
      <Card className="p-6"><ClassForm action={saveClassAction.bind(null, null)} programs={o.programs} levels={o.levels} tutors={t} defaultCapacity={s.defaultClassCapacity} redirectTo="/admin/classes" /></Card>
    </>
  );
}
