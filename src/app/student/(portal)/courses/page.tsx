import Link from "next/link";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess, listAccessibleCourses } from "@/lib/access";
import { getCourseProgress } from "../../_lib/queries";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";

export const metadata = { title: "Kursus" };

export default async function Courses() {
  const me = await requirePortalStudent();
  const access = await getStudentAccess(me.student.id);
  const list = await listAccessibleCourses(access);
  const prog = await getCourseProgress(access, list.map((c) => c.id));
  return (
    <>
      <PageHeader title="Kursus saya" description="Kursus sesuai program dan level kamu." />
      {list.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const p = prog.get(c.id);
            return (
              <Link key={c.id} href={`/student/courses/${c.id}`} className="group overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="relative aspect-[16/8] bg-gradient-to-br from-navy-800 to-royal-600">
                  {c.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
                  )}
                </div>
                <div className="p-5">
                  <h2 className="font-display text-lg font-bold text-navy-900">{c.title}</h2>
                  {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p>}
                  <ProgressBar value={p?.percent ?? 0} className="mt-4" label={`${p?.completed ?? 0}/${p?.total ?? 0} materi selesai`} />
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState title="Belum ada kursus" description="Kursus akan tampil setelah kamu terdaftar di program dan admin mempublikasikan materi." />
      )}
    </>
  );
}
