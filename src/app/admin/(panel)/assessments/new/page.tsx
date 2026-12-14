import { requireStaff } from "@/lib/auth/session";
import { Card, PageHeader } from "@/components/ui/primitives";
import { workOptions } from "../../assignments/options";
import { saveAssessmentAction } from "../actions";
import { AssessmentForm } from "../assessment-form";

export default async function NewAssessment() {
  const me = await requireStaff("assessments.manage");
  const o = await workOptions(me);
  return (
    <>
      <PageHeader title="Buat quiz" breadcrumb={[{ label: "Quiz & Ujian", href: "/admin/assessments" }, { label: "Baru" }]} description="Setelah disimpan, tambahkan soal di halaman quiz." />
      <Card className="p-6"><AssessmentForm action={saveAssessmentAction.bind(null, null)} courses={o.courses} classes={o.classes} redirectTo="/admin/assessments" /></Card>
    </>
  );
}
