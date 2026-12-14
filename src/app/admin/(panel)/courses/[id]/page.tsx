import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, count, eq, inArray } from "drizzle-orm";
import { Copy, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { db } from "@/db";
import { assessments, assignments, courses, learningResources, lessons, levels, modules, programs } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { ActionButton } from "@/components/admin/learning/action-button";
import { Meta, Notice } from "@/components/admin/learning/bits";
import { CourseBuilder, type BuilderModule } from "@/components/admin/learning/course-builder";
import { isUuid } from "@/components/admin/learning/server/util";
import { deleteCourse, duplicateCourse, setCourseStatus } from "../_lib/actions";

export const metadata = { title: "Course builder" };

export default async function CourseBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("learning.manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [row] = await db
    .select({ course: courses, programName: programs.name, levelName: levels.name })
    .from(courses)
    .innerJoin(programs, eq(programs.id, courses.programId))
    .leftJoin(levels, eq(levels.id, courses.levelId))
    .where(eq(courses.id, id))
    .limit(1);
  if (!row) notFound();
  const c = row.course;

  const [mods, ls, [asg], [asm]] = await Promise.all([
    db.select().from(modules).where(eq(modules.courseId, id)).orderBy(asc(modules.sortOrder), asc(modules.createdAt)),
    db
      .select({
        id: lessons.id,
        moduleId: lessons.moduleId,
        title: lessons.title,
        status: lessons.status,
        publishAt: lessons.publishAt,
        durationMinutes: lessons.durationMinutes,
        accessMode: lessons.accessMode,
      })
      .from(lessons)
      .where(eq(lessons.courseId, id))
      .orderBy(asc(lessons.sortOrder), asc(lessons.createdAt)),
    db.select({ n: count() }).from(assignments).where(eq(assignments.courseId, id)),
    db.select({ n: count() }).from(assessments).where(eq(assessments.courseId, id)),
  ]);
  const resCounts = ls.length
    ? await db
        .select({ lessonId: learningResources.lessonId, n: count() })
        .from(learningResources)
        .where(inArray(learningResources.lessonId, ls.map((l) => l.id)))
        .groupBy(learningResources.lessonId)
    : [];
  const resMap = new Map(resCounts.map((r) => [r.lessonId, Number(r.n)]));

  const builderModules: BuilderModule[] = mods.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    status: m.status,
    lessons: ls
      .filter((l) => l.moduleId === m.id)
      .map((l) => ({
        id: l.id,
        title: l.title,
        status: l.status,
        publishAt: l.publishAt?.toISOString() ?? null,
        durationMinutes: l.durationMinutes,
        accessMode: l.accessMode,
        resourceCount: resMap.get(l.id) ?? 0,
      })),
  }));
  const published = ls.filter((l) => l.status === "published").length;
  const totalRes = [...resMap.values()].reduce((a, b) => a + b, 0);

  return (
    <div>
      <PageHeader
        title={c.title}
        breadcrumb={[{ label: "Course", href: "/admin/courses" }, { label: c.title }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={c.status} /> {row.programName}
            {row.levelName ? ` · ${row.levelName}` : " · semua level"}
          </span>
        }
        actions={
          <>
            <ActionButton
              action={setCourseStatus.bind(null, c.id, c.status === "published" ? "draft" : "published")}
              variant={c.status === "published" ? "secondary" : "primary"}
              icon={c.status === "published" ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              confirm={
                c.status === "published"
                  ? { title: "Sembunyikan course?", description: "Course akan dijadikan draft dan tidak terlihat oleh siswa.", confirmLabel: "Jadikan draft" }
                  : undefined
              }
            >
              {c.status === "published" ? "Jadikan draft" : "Publikasikan"}
            </ActionButton>
            <ButtonLink href={`/admin/courses/${c.id}/edit`} variant="secondary" size="sm">
              <Pencil className="size-4" /> Edit info
            </ButtonLink>
            <ActionButton
              action={duplicateCourse.bind(null, c.id)}
              icon={<Copy className="size-4" />}
              confirm={{ title: "Duplikat course?", description: "Modul, lesson, dan resource disalin ke course baru berstatus draft.", confirmLabel: "Duplikat" }}
            >
              Duplikat
            </ActionButton>
            <ActionButton
              action={deleteCourse.bind(null, c.id)}
              variant="ghost"
              icon={<Trash2 className="size-4 text-danger-600" />}
              confirm={{
                title: "Hapus course ini?",
                description: "Semua modul, lesson, resource, tugas & kuis ikut terhapus. Ditolak bila sudah ada data siswa.",
                confirmLabel: "Hapus permanen",
                danger: true,
              }}
            >
              Hapus
            </ActionButton>
          </>
        }
      />

      <Card className="mb-6 p-5">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Meta label="Modul">{mods.length}</Meta>
          <Meta label="Lesson published">
            {published} / {ls.length}
          </Meta>
          <Meta label="Resource">{totalRes}</Meta>
          <Meta label="Tugas">
            <Link className="text-royal-600 hover:underline" href={`/admin/assignments?course=${c.id}`}>
              {Number(asg?.n ?? 0)} tugas
            </Link>
          </Meta>
          <Meta label="Kuis">
            <Link className="text-royal-600 hover:underline" href={`/admin/assessments?course=${c.id}`}>
              {Number(asm?.n ?? 0)} kuis
            </Link>
          </Meta>
        </dl>
        {c.status !== "published" && (
          <Notice tone="warning" className="mt-4">
            Course ini berstatus <strong>{c.status === "draft" ? "Draft" : "Diarsipkan"}</strong> — siswa belum dapat melihatnya walaupun lesson sudah dipublikasikan.
          </Notice>
        )}
      </Card>

      <CourseBuilder courseId={c.id} modules={builderModules} />
    </div>
  );
}
