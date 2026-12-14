import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess } from "@/lib/access";
import { getEnrollments, getSchedules } from "../../_lib/queries";
import { getPage, sp } from "@/lib/pagination";
import { Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Jadwal" };

export default async function Schedule({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePortalStudent();
  const q = await searchParams;
  const which = sp(q, "when") === "past" ? "past" : "upcoming";
  const { page, perPage, offset } = getPage(q, 15);
  const access = await getStudentAccess(me.student.id);
  const [{ rows, total }, enr] = await Promise.all([getSchedules(access.classIds, which, { limit: perPage, offset }), getEnrollments(me.student.id, { activeOnly: true })]);
  const notes = enr.filter((e) => e.scheduleNote);
  return (
    <>
      <PageHeader title="Jadwal kelas" />
      {notes.length > 0 && <Card className="mb-5 p-5 text-sm">{notes.map((e) => <p key={e.id}><span className="font-semibold text-navy-900">{e.className}:</span> {e.scheduleNote}{e.location ? ` · ${e.location}` : ""}</p>)}</Card>}
      <div className="mb-5 flex gap-2">{(["upcoming", "past"] as const).map((w) => <Link key={w} href={`?when=${w}`} className={cn("h-9 rounded-full border px-4 text-sm leading-9 font-medium", which === w ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong bg-white")}>{w === "upcoming" ? "Mendatang" : "Riwayat"}</Link>)}</div>
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((s) => (
            <li key={s.id} className="flex gap-4 rounded-2xl border border-line bg-white p-5">
              <div className="grid w-16 shrink-0 place-items-center rounded-xl bg-sky-50 py-2 text-center"><span className="text-xs text-muted uppercase">{formatDate(s.startsAt, { month: "short" })}</span><span className="font-display text-2xl font-bold text-navy-900">{formatDate(s.startsAt, { day: "numeric" })}</span></div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-navy-900">{s.title || s.className}</p>
                <p className="flex items-center gap-1 text-sm text-muted"><CalendarDays className="size-4" />{formatDateTime(s.startsAt)}{s.endsAt ? ` – ${formatDateTime(s.endsAt)}` : ""}</p>
                {(s.location || s.classLocation) && <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="size-4" />{s.location || s.classLocation}</p>}
                {s.note && <p className="mt-1 text-sm text-navy-800">{s.note}</p>}
              </div>
              {(s.status === "cancelled" || s.status === "rescheduled") && <Badge tone="warning">{s.status === "cancelled" ? "Dibatalkan" : "Dijadwal ulang"}</Badge>}
            </li>
          ))}
        </ul>
      ) : <EmptyState title={which === "upcoming" ? "Belum ada jadwal mendatang" : "Belum ada riwayat"} />}
      <div className="mt-6"><Pagination page={page} perPage={perPage} total={total} basePath="/student/schedule" params={{ when: which }} /></div>
    </>
  );
}
