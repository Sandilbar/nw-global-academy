import Link from "next/link";
import { and, asc, count, eq, ilike, inArray, or } from "drizzle-orm";
import { BookOpen, Copy, LayoutList, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { courses, lessons, levels, modules, programs } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { formatDate } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, Pagination, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { FilterBar } from "@/components/admin/learning/filter-bar";
import { ActionButton } from "@/components/admin/learning/action-button";
import { IconLink } from "@/components/admin/learning/bits";
import { COURSE_STATUSES, statusOptions } from "@/components/admin/learning/labels";
import { isUuid, likeTerm } from "@/components/admin/learning/server/util";
import { loadProgramsAndLevels } from "@/components/admin/learning/server/options";
import { deleteCourse, duplicateCourse } from "./_lib/actions";

export const metadata = { title: "Course & Materi" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function CoursesPage({ searchParams }: { searchParams: SP }) {
  await requireStaff("learning.manage");
  const params = await searchParams;
  const q = sp(params, "q").trim();
  const program = isUuid(sp(params, "program")) ? sp(params, "program") : "";
  const level = isUuid(sp(params, "level")) ? sp(params, "level") : "";
  const status = (COURSE_STATUSES as readonly string[]).includes(sp(params, "status")) ? sp(params, "status") : "";
  const { page, perPage, limit, offset } = getPage(params, 20);

  const where = and(
    q ? or(ilike(courses.title, likeTerm(q)), ilike(courses.slug, likeTerm(q))) : undefined,
    program ? eq(courses.programId, program) : undefined,
    level ? eq(courses.levelId, level) : undefined,
    status ? eq(courses.status, status as (typeof COURSE_STATUSES)[number]) : undefined,
  );

  const [{ programs: progs, levels: lvls }, rows, [{ total }]] = await Promise.all([
    loadProgramsAndLevels(),
    db
      .select({
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        status: courses.status,
        coverUrl: courses.coverUrl,
        sortOrder: courses.sortOrder,
        updatedAt: courses.updatedAt,
        programName: programs.name,
        levelName: levels.name,
      })
      .from(courses)
      .innerJoin(programs, eq(programs.id, courses.programId))
      .leftJoin(levels, eq(levels.id, courses.levelId))
      .where(where)
      .orderBy(asc(programs.sortOrder), asc(courses.sortOrder), asc(courses.title))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(courses).where(where),
  ]);

  const ids = rows.map((r) => r.id);
  const [modCounts, lessonCounts] = ids.length
    ? await Promise.all([
        db.select({ courseId: modules.courseId, n: count() }).from(modules).where(inArray(modules.courseId, ids)).groupBy(modules.courseId),
        db
          .select({ courseId: lessons.courseId, status: lessons.status, n: count() })
          .from(lessons)
          .where(inArray(lessons.courseId, ids))
          .groupBy(lessons.courseId, lessons.status),
      ])
    : [[], []];
  const modMap = new Map(modCounts.map((m) => [m.courseId, Number(m.n)]));
  const lessonMap = new Map<string, { total: number; published: number }>();
  for (const l of lessonCounts) {
    const e = lessonMap.get(l.courseId) ?? { total: 0, published: 0 };
    e.total += Number(l.n);
    if (l.status === "published") e.published += Number(l.n);
    lessonMap.set(l.courseId, e);
  }

  const programName = new Map(progs.map((p) => [p.id, p.name]));
  const filtered = !!(q || program || level || status);

  return (
    <div>
      <PageHeader
        title="Course & Materi"
        description="Kelola course per program/level, susun modul & lesson, lalu publikasikan untuk siswa."
        breadcrumb={[{ label: "Pembelajaran" }, { label: "Course" }]}
        actions={
          <>
            <ButtonLink href="/admin/modules" variant="secondary" size="sm">
              <LayoutList className="size-4" /> Semua modul
            </ButtonLink>
            <ButtonLink href="/admin/courses/new" size="sm">
              <Plus className="size-4" /> Course baru
            </ButtonLink>
          </>
        }
      />
      <Card>
        <FilterBar
          action="/admin/courses"
          q={q}
          searchPlaceholder="Cari judul atau slug course…"
          filters={[
            { name: "program", label: "Program", value: program, options: progs.map((p) => ({ value: p.id, label: p.name })) },
            {
              name: "level",
              label: "Level",
              value: level,
              options: lvls.filter((l) => !program || l.programId === program).map((l) => ({ value: l.id, label: `${programName.get(l.programId) ?? ""} · ${l.name}` })),
            },
            { name: "status", label: "Status", value: status, options: statusOptions(COURSE_STATUSES) },
          ]}
        />
        {rows.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="size-5" />}
            title={filtered ? "Tidak ada course yang cocok" : "Belum ada course"}
            description={filtered ? "Ubah kata kunci atau filter pencarian." : "Buat course pertama untuk sebuah program/level, lalu tambahkan modul dan lesson."}
            action={
              !filtered && (
                <ButtonLink href="/admin/courses/new" size="sm">
                  <Plus className="size-4" /> Course baru
                </ButtonLink>
              )
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Course</Th>
                  <Th>Program / Level</Th>
                  <Th className="text-center">Modul</Th>
                  <Th className="text-center">Lesson</Th>
                  <Th>Status</Th>
                  <Th>Diperbarui</Th>
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const lc = lessonMap.get(c.id) ?? { total: 0, published: 0 };
                  return (
                    <tr key={c.id} className="hover:bg-paper/60">
                      <Td>
                        <div className="flex items-center gap-3">
                          {c.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={c.coverUrl} alt="" className="size-10 shrink-0 rounded-lg border border-line object-cover" />
                          ) : (
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-sky-50 text-navy-700">
                              <BookOpen className="size-4" aria-hidden />
                            </span>
                          )}
                          <div className="min-w-0">
                            <Link href={`/admin/courses/${c.id}`} className="font-medium text-navy-900 hover:text-royal-600 hover:underline">
                              {c.title}
                            </Link>
                            <p className="truncate text-xs text-muted">/{c.slug}</p>
                          </div>
                        </div>
                      </Td>
                      <Td className="text-sm">
                        {c.programName}
                        {c.levelName ? <span className="text-muted"> · {c.levelName}</span> : <span className="text-muted"> · semua level</span>}
                      </Td>
                      <Td className="text-center tabular-nums">{modMap.get(c.id) ?? 0}</Td>
                      <Td className="text-center tabular-nums">
                        {lc.published}/{lc.total}
                        <span className="sr-only"> lesson published</span>
                      </Td>
                      <Td>
                        <StatusBadge status={c.status} />
                      </Td>
                      <Td className="text-sm whitespace-nowrap text-muted">{formatDate(c.updatedAt, { day: "numeric", month: "short", year: "numeric" })}</Td>
                      <Td>
                        <div className="flex items-center justify-end gap-1">
                          <ButtonLink href={`/admin/courses/${c.id}`} variant="secondary" size="sm" className="h-8 px-3">
                            Builder
                          </ButtonLink>
                          <IconLink href={`/admin/courses/${c.id}/edit`} label={`Edit info course ${c.title}`}>
                            <Pencil className="size-4" />
                          </IconLink>
                          <ActionButton
                            variant="icon"
                            label={`Duplikat course ${c.title}`}
                            icon={<Copy className="size-4" />}
                            action={duplicateCourse.bind(null, c.id)}
                            confirm={{
                              title: "Duplikat course?",
                              description: "Semua modul, lesson, dan resource akan disalin ke course baru berstatus draft. File materi tidak digandakan.",
                              confirmLabel: "Duplikat",
                            }}
                          />
                          <ActionButton
                            variant="icon"
                            label={`Hapus course ${c.title}`}
                            icon={<Trash2 className="size-4 text-danger-600" />}
                            action={deleteCourse.bind(null, c.id)}
                            confirm={{
                              title: `Hapus "${c.title}"?`,
                              description:
                                "Semua modul, lesson, resource, tugas, dan kuis di course ini ikut terhapus. Penghapusan ditolak bila sudah ada data siswa — gunakan status Diarsipkan.",
                              confirmLabel: "Hapus permanen",
                              danger: true,
                            }}
                          />
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} perPage={perPage} total={Number(total)} basePath="/admin/courses" params={{ q, program, level, status }} />
          </>
        )}
      </Card>
    </div>
  );
}
