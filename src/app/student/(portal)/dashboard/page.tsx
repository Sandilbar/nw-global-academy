import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, ClipboardCheck, FileText, PlayCircle } from "lucide-react";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess, listAccessibleCourses, listVisibleLessonIds } from "@/lib/access";
import { getContinueLesson, getCourseProgress, getEnrollments, getLessonCards, getSchedules, getStudentAnnouncements, getStudentAssessments, getStudentAssignments, tutorDisplayName } from "../../_lib/queries";
import { Badge, Card, EmptyState, ProgressBar } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const me = await requirePortalStudent();
  const { welcome } = await searchParams;
  const access = await getStudentAccess(me.student.id);
  const [enrollments, courseList, assignments, assessments, sched, ann] = await Promise.all([
    getEnrollments(me.student.id, { activeOnly: true }),
    listAccessibleCourses(access),
    getStudentAssignments(access),
    getStudentAssessments(access),
    getSchedules(access.classIds, "upcoming", { limit: 3 }),
    getStudentAnnouncements(access, { limit: 3 }),
  ]);
  const lessonIdsByCourse = await Promise.all(courseList.map((c) => listVisibleLessonIds(access, c.id)));
  const allIds = lessonIdsByCourse.flat();
  const [progress, cont, latest] = await Promise.all([getCourseProgress(access, courseList.map((c) => c.id)), getContinueLesson(me.student.id, allIds), getLessonCards(allIds, { latest: 4 })]);
  const contCard = cont ? (await getLessonCards([cont.lessonId]))[0] : null;
  const pendingAsg = assignments.filter((a) => a.pending && !a.closed).sort((a, b) => (a.assignment.deadline?.getTime() ?? Infinity) - (b.assignment.deadline?.getTime() ?? Infinity));
  const openQuiz = assessments.filter((a) => a.window === "open" && (a.canStart || a.inProgress));
  const totals = [...progress.values()].reduce((t, p) => ({ total: t.total + p.total, done: t.done + p.completed }), { total: 0, done: 0 });
  const overall = totals.total ? Math.round((totals.done / totals.total) * 100) : 0;
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-navy-900 p-7 text-white sm:p-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgb(216_170_85/0.3),transparent_40%)]" />
        <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-sm text-gold-300">{welcome ? "Akunmu sudah aktif 🎉" : "Selamat datang kembali"}</p>
            <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Hi, {me.student.fullName.split(" ")[0]}!</h1>
            <p className="mt-2 text-white/70">{enrollments.map((e) => [e.programName, e.levelName, e.className].filter(Boolean).join(" · ")).join(" | ") || "Kamu belum terdaftar di kelas aktif."}</p>
            {enrollments[0]?.tutors.length ? <p className="mt-1 text-sm text-white/55">Tutor: {enrollments[0].tutors.map(tutorDisplayName).join(", ")}</p> : null}
          </div>
          {totals.total > 0 && (
            <div className="min-w-56 rounded-2xl bg-white/10 p-5">
              <p className="text-xs tracking-wider text-white/60 uppercase">Progres keseluruhan</p>
              <p className="mt-1 font-display text-3xl font-bold">{overall}%</p>
              <div className="mt-2 h-2 rounded-full bg-white/15"><div className="h-2 rounded-full bg-gold-500" style={{ width: `${overall}%` }} /></div>
              <p className="mt-2 text-xs text-white/55">{totals.done} dari {totals.total} materi selesai</p>
            </div>
          )}
        </div>
      </section>

      {contCard && (
        <Link href={`/student/lessons/${contCard.id}`} className="group flex items-center gap-5 rounded-2xl border border-line bg-white p-5 transition hover:border-royal-600 hover:shadow-soft">
          <PlayCircle className="size-11 shrink-0 text-royal-600" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">{cont!.mode === "continue" ? "Lanjutkan belajar" : cont!.mode === "start" ? "Mulai belajar" : "Materi berikutnya"}</p>
            <p className="truncate font-display text-lg font-bold text-navy-900">{contCard.title}</p>
            <p className="truncate text-sm text-muted">{contCard.courseTitle} · {contCard.moduleTitle}</p>
          </div>
          <ArrowRight className="size-5 text-navy-800 transition group-hover:translate-x-1" />
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><BookOpen className="size-5 text-royal-600" />Kursus saya</h2>
          {courseList.length ? (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {courseList.map((c) => {
                const p = progress.get(c.id);
                return (
                  <li key={c.id}>
                    <Link href={`/student/courses/${c.id}`} className="block rounded-2xl border border-line p-4 hover:border-navy-800">
                      <p className="font-semibold text-navy-900">{c.title}</p>
                      <ProgressBar value={p?.percent ?? 0} className="mt-3" label={`${p?.completed ?? 0}/${p?.total ?? 0} materi`} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState className="mt-4" title="Belum ada kursus" description="Materi akan muncul setelah admin menambahkan kursus untuk program/level kamu." />
          )}
        </Card>
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><CalendarDays className="size-5 text-royal-600" />Jadwal terdekat</h2>
          {sched.rows.length ? (
            <ul className="mt-4 space-y-3">{sched.rows.map((s) => <li key={s.id} className="rounded-xl bg-paper p-3"><p className="text-sm font-semibold text-navy-900">{s.title || s.className}</p><p className="text-xs text-muted">{formatDateTime(s.startsAt)}{s.location || s.classLocation ? ` · ${s.location || s.classLocation}` : ""}</p>{(s.status === "cancelled" || s.status === "rescheduled") && <Badge tone="warning" className="mt-1">{s.status === "cancelled" ? "Dibatalkan" : "Dijadwal ulang"}</Badge>}</li>)}</ul>
          ) : <p className="mt-4 text-sm text-muted">Belum ada jadwal mendatang.</p>}
          <Link href="/student/schedule" className="mt-4 inline-block text-sm font-semibold text-royal-600">Semua jadwal →</Link>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><FileText className="size-5 text-royal-600" />Tugas belum selesai</h2>
          {pendingAsg.length ? (
            <ul className="mt-4 divide-y divide-line">{pendingAsg.slice(0, 5).map((a) => <li key={a.assignment.id} className="py-3"><Link href={`/student/assignments/${a.assignment.id}`} className="font-medium text-navy-900 hover:text-royal-600">{a.assignment.title}</Link><p className="text-xs text-muted">{a.assignment.deadline ? `Deadline ${formatDateTime(a.assignment.deadline)}` : "Tanpa deadline"}{a.overdue && <span className="ml-2 font-semibold text-danger-600">Terlambat</span>}{a.state === "revision_required" && <span className="ml-2 font-semibold text-warning-600">Perlu revisi</span>}</p></li>)}</ul>
          ) : <p className="mt-4 text-sm text-muted">Tidak ada tugas tertunda. 👍</p>}
        </Card>
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><ClipboardCheck className="size-5 text-royal-600" />Quiz terbuka</h2>
          {openQuiz.length ? (
            <ul className="mt-4 divide-y divide-line">{openQuiz.slice(0, 5).map((a) => <li key={a.assessment.id} className="py-3"><Link href={`/student/assessments/${a.assessment.id}`} className="font-medium text-navy-900 hover:text-royal-600">{a.assessment.title}</Link><p className="text-xs text-muted">{a.inProgress ? "Sedang dikerjakan" : a.assessment.availableUntil ? `Sampai ${formatDateTime(a.assessment.availableUntil)}` : "Terbuka"}</p></li>)}</ul>
          ) : <p className="mt-4 text-sm text-muted">Tidak ada quiz yang sedang dibuka.</p>}
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-navy-900">Pengumuman</h2>
          {ann.rows.length ? (
            <ul className="mt-4 space-y-3">{ann.rows.map((a) => <li key={a.id}><p className="text-sm font-semibold text-navy-900">{a.title}</p><p className="text-xs text-muted">{formatDate(a.startsAt ?? a.createdAt)}</p></li>)}</ul>
          ) : <p className="mt-4 text-sm text-muted">Belum ada pengumuman.</p>}
          <Link href="/student/announcements" className="mt-4 inline-block text-sm font-semibold text-royal-600">Lihat semua →</Link>
        </Card>
      </div>

      {latest.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-bold text-navy-900">Materi terbaru</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{latest.map((l) => <li key={l.id}><Link href={`/student/lessons/${l.id}`} className="block h-full rounded-2xl border border-line bg-white p-4 hover:border-navy-800"><p className="text-xs text-muted">{l.courseTitle}</p><p className="mt-1 font-semibold text-navy-900">{l.title}</p></Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}
