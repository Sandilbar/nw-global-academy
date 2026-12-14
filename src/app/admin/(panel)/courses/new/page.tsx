import { requireStaff } from "@/lib/auth/session";
import { Card, CardHeader, PageHeader } from "@/components/ui/primitives";
import { CourseForm } from "@/components/admin/learning/course-form";
import { loadProgramsAndLevels } from "@/components/admin/learning/server/options";

export const metadata = { title: "Course baru" };

export default async function NewCoursePage() {
  await requireStaff("learning.manage");
  const { programs, levels } = await loadProgramsAndLevels();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Course baru" breadcrumb={[{ label: "Course", href: "/admin/courses" }, { label: "Baru" }]} />
      <Card>
        <CardHeader title="Informasi course" description="Setelah dibuat, Anda akan diarahkan ke builder untuk menyusun modul & lesson." />
        <CourseForm programs={programs} levels={levels} cancelHref="/admin/courses" />
      </Card>
    </div>
  );
}
