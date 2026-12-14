import { Pin } from "lucide-react";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess } from "@/lib/access";
import { getStudentAnnouncements } from "../../_lib/queries";
import { getPage } from "@/lib/pagination";
import { safeUrl } from "@/lib/sanitize";
import { Badge, EmptyState, PageHeader, Pagination, Prose } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Pengumuman" };

export default async function Announcements({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePortalStudent();
  const { page, perPage, offset } = getPage(await searchParams, 10);
  const { rows, total } = await getStudentAnnouncements(await getStudentAccess(me.student.id), { limit: perPage, offset });
  return (
    <>
      <PageHeader title="Pengumuman" />
      {rows.length ? (
        <ul className="grid gap-4">
          {rows.map((a) => (
            <li key={a.id} className="rounded-2xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-center gap-2">
                {a.pinned && <Pin className="size-4 text-gold-600" aria-label="Disematkan" />}
                <h2 className="font-display text-lg font-bold text-navy-900">{a.title}</h2>
                {a.kind === "important" && <Badge tone="danger">Penting</Badge>}
                {a.className ? <Badge tone="navy">{a.className}</Badge> : a.programName ? <Badge tone="navy">{a.programName}</Badge> : null}
              </div>
              <p className="mt-1 text-xs text-muted">{formatDate(a.startsAt ?? a.createdAt)}</p>
              <Prose html={a.body} className="mt-3 text-sm" />
              {safeUrl(a.linkUrl) && <a href={safeUrl(a.linkUrl)!} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-royal-600">{a.linkLabel || "Selengkapnya"} →</a>}
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Belum ada pengumuman" />}
      <div className="mt-6"><Pagination page={page} perPage={perPage} total={total} basePath="/student/announcements" /></div>
    </>
  );
}
