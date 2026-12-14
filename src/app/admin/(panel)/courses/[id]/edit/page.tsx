import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { Card, CardHeader, PageHeader } from "@/components/ui/primitives";
import { CourseForm } from "@/components/admin/learning/course-form";
import { loadProgramsAndLevels } from "@/components/admin/learning/server/options";
import { isUuid } from "@/components/admin/learning/server/util";

export const metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("learning.manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [[course], { programs, levels }] = await Promise.all([db.select().from(courses).where(eq(courses.id, id)).limit(1), loadProgramsAndLevels()]);
  if (!course) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Edit info course"
        breadcrumb={[{ label: "Course", href: "/admin/courses" }, { label: course.title, href: `/admin/courses/${id}` }, { label: "Edit" }]}
      />
      <Card>
        <CardHeader title="Informasi course" />
        <CourseForm programs={programs} levels={levels} course={course} cancelHref={`/admin/courses/${id}`} />
      </Card>
    </div>
  );
}
