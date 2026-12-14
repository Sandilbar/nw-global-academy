import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { CheckCircle2, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { db } from "@/db";
import { assignments, learningResources, mediaAssets } from "@/db/schema";
import { requirePortalStudent, isUuid } from "../../../_lib/guard";
import { getAccessibleLesson, getStudentAccess, listVisibleLessonIds } from "@/lib/access";
import { getLessonCards, getLessonProgressMap, recordLessonView } from "../../../_lib/queries";
import { setLessonCompletionAction } from "../../../_actions/learning";
import { ResourceView } from "@/components/student/resource-view";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, PageHeader, Prose } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requirePortalStudent();
  const access = await getStudentAccess(me.student.id);
  const row = await getAccessibleLesson(access, id);
  if (!row) notFound();
  const { lesson, course, module } = row;
  await recordLessonView(me.student.id, me.id, lesson);
  const [res, ids, prog, asg] = await Promise.all([
    db
      .select({ r: learningResources, mime: mediaAssets.mimeType, fileName: mediaAssets.displayName })
      .from(learningResources)
      .leftJoin(mediaAssets, eq(mediaAssets.id, learningResources.assetId))
      .where(eq(learningResources.lessonId, id))
      .orderBy(asc(learningResources.sortOrder)),
    listVisibleLessonIds(access, course.id),
    getLessonProgressMap(me.student.id, [id]),
    db.select({ id: assignments.id, title: assignments.title, deadline: assignments.deadline, classId: assignments.classId }).from(assignments).where(and(eq(assignments.lessonId, id), inArray(assignments.status, ["published", "closed"]))),
  ]);
  const idx = ids.indexOf(id);
  const [prev, next] = await getLessonCards([ids[idx - 1], ids[idx + 1]].filter(Boolean) as string[]).then((c) => [c.find((x) => x.id === ids[idx - 1]), c.find((x) => x.id === ids[idx + 1])]);
  const done = prog.get(id)?.status === "completed";
  const myAsg = asg.filter((a) => !a.classId || access.classIds.includes(a.classId));
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={lesson.title} breadcrumb={[{ label: "Kursus", href: "/student/courses" }, { label: course.title, href: `/student/courses/${course.id}` }, { label: module.title }]} description={lesson.durationMinutes ? <span className="inline-flex items-center gap-1"><Clock className="size-4" />{lesson.durationMinutes} menit</span> : undefined} />
      {lesson.objectives.length > 0 && (
        <Card className="mb-6 border-gold-300/60 bg-gold-100/30 p-5">
          <p className="text-sm font-semibold text-navy-900">Tujuan pembelajaran</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-navy-800">{lesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        </Card>
      )}
      {lesson.description && <p className="mb-6 text-muted">{lesson.description}</p>}
      {lesson.content && <Card className="mb-6 p-6"><Prose html={lesson.content} /></Card>}
      {res.length > 0 && <div className="mb-6 space-y-4">{res.map(({ r, mime, fileName }) => <ResourceView key={r.id} r={{ id: r.id, type: r.type, title: r.title, description: r.description, assetId: r.assetId, url: r.url, allowDownload: r.allowDownload, mime, fileName }} />)}</div>}
      {myAsg.length > 0 && (
        <Card className="mb-6 p-5">
          <p className="font-semibold text-navy-900">Tugas untuk materi ini</p>
          <ul className="mt-2 space-y-2">{myAsg.map((a) => <li key={a.id}><Link href={`/student/assignments/${a.id}`} className="font-medium text-royal-600 hover:underline">{a.title}</Link>{a.deadline && <span className="text-sm text-muted"> · deadline {formatDateTime(a.deadline)}</span>}</li>)}</ul>
        </Card>
      )}
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <ActionForm action={setLessonCompletionAction}>
          <input type="hidden" name="lessonId" value={id} />
          <input type="hidden" name="completed" value={done ? "0" : "1"} />
          {done ? (
            <div className="flex items-center gap-3"><span className="flex items-center gap-2 font-semibold text-success-600"><CheckCircle2 className="size-5" />Selesai</span><SubmitButton variant="ghost" size="sm">Batalkan</SubmitButton></div>
          ) : (
            <SubmitButton variant="accent"><CheckCircle2 className="size-4" />Tandai selesai</SubmitButton>
          )}
        </ActionForm>
        <div className="flex gap-2">
          {prev && <Link href={`/student/lessons/${prev.id}`} className="inline-flex h-11 items-center gap-1 rounded-full border border-line-strong px-4 text-sm font-medium text-navy-800 hover:border-navy-800"><ChevronLeft className="size-4" />Sebelumnya</Link>}
          {next && <Link href={`/student/lessons/${next.id}`} className="inline-flex h-11 items-center gap-1 rounded-full bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800">Berikutnya<ChevronRight className="size-4" /></Link>}
        </div>
      </div>
    </div>
  );
}
