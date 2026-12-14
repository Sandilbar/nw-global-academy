import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, Clock, PlayCircle } from "lucide-react";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { lessons, modules } from "@/db/schema";
import { requirePortalStudent, isUuid } from "../../../_lib/guard";
import { getAccessibleCourse, getStudentAccess, listVisibleLessonIds } from "@/lib/access";
import { getContinueLesson, getLessonProgressMap } from "../../../_lib/queries";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";

export default async function CourseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requirePortalStudent();
  const access = await getStudentAccess(me.student.id);
  const course = await getAccessibleCourse(access, id);
  if (!course) notFound();
  const ids = await listVisibleLessonIds(access, id);
  const [rows, prog, cont] = await Promise.all([
    ids.length
      ? db.select({ id: lessons.id, title: lessons.title, durationMinutes: lessons.durationMinutes, moduleId: modules.id, moduleTitle: modules.title, moduleDesc: modules.description }).from(lessons).innerJoin(modules, eq(modules.id, lessons.moduleId)).where(inArray(lessons.id, ids)).orderBy(asc(modules.sortOrder), asc(lessons.sortOrder))
      : Promise.resolve([] as { id: string; title: string; durationMinutes: number | null; moduleId: string; moduleTitle: string; moduleDesc: string | null }[]),
    getLessonProgressMap(me.student.id, ids),
    getContinueLesson(me.student.id, ids),
  ]);
  const groups = new Map<string, { title: string; desc: string | null; items: typeof rows }>();
  for (const r of rows) {
    const g = groups.get(r.moduleId) ?? { title: r.moduleTitle, desc: r.moduleDesc, items: [] };
    g.items.push(r);
    groups.set(r.moduleId, g);
  }
  const done = ids.filter((l) => prog.get(l)?.status === "completed").length;
  const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
  return (
    <>
      <PageHeader title={course.title} description={course.description ?? undefined} breadcrumb={[{ label: "Kursus", href: "/student/courses" }, { label: course.title }]} actions={cont ? <Link href={`/student/lessons/${cont.lessonId}`} className={buttonClass("primary")}><PlayCircle className="size-4" />{cont.mode === "continue" ? "Lanjutkan" : "Mulai"}</Link> : undefined} />
      <Card className="mb-6 p-5"><ProgressBar value={pct} label={`${done} dari ${ids.length} materi selesai`} /></Card>
      {groups.size === 0 ? (
        <EmptyState title="Materi belum tersedia" description="Tutor belum mempublikasikan materi untuk kursus ini." />
      ) : (
        <div className="space-y-5">
          {[...groups.entries()].map(([mid, g], i) => (
            <Card key={mid} className="overflow-hidden">
              <div className="border-b border-line bg-paper px-5 py-4">
                <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">Modul {i + 1}</p>
                <h2 className="font-display text-lg font-bold text-navy-900">{g.title}</h2>
                {g.desc && <p className="mt-1 text-sm text-muted">{g.desc}</p>}
              </div>
              <ul className="divide-y divide-line">
                {g.items.map((l) => {
                  const st = prog.get(l.id)?.status;
                  return (
                    <li key={l.id}>
                      <Link href={`/student/lessons/${l.id}`} className="flex min-h-14 items-center gap-4 px-5 py-3 hover:bg-sky-50/60">
                        {st === "completed" ? <CheckCircle2 className="size-5 shrink-0 text-success-600" /> : st === "in_progress" ? <PlayCircle className="size-5 shrink-0 text-royal-600" /> : <Circle className="size-5 shrink-0 text-line-strong" />}
                        <span className="flex-1 font-medium text-navy-900">{l.title}</span>
                        {l.durationMinutes && <span className="flex items-center gap-1 text-xs text-muted"><Clock className="size-3.5" />{l.durationMinutes} mnt</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
