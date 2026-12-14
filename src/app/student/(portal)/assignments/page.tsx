import Link from "next/link";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess } from "@/lib/access";
import { getStudentAssignments } from "../../_lib/queries";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { cn, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Tugas" };
const TABS = [["todo", "Belum selesai"], ["submitted", "Dikumpulkan"], ["done", "Dinilai"], ["all", "Semua"]] as const;

export default async function Assignments({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requirePortalStudent();
  const tab = (await searchParams).tab ?? "todo";
  const all = await getStudentAssignments(await getStudentAccess(me.student.id));
  const list = all
    .filter((a) => (tab === "todo" ? a.pending : tab === "submitted" ? a.state === "submitted" : tab === "done" ? a.state === "reviewed" || a.state === "completed" : true))
    .sort((a, b) => (a.assignment.deadline?.getTime() ?? Infinity) - (b.assignment.deadline?.getTime() ?? Infinity));
  return (
    <>
      <PageHeader title="Tugas" description="Kumpulkan tugas sebelum deadline." />
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {TABS.map(([k, l]) => <Link key={k} href={`?tab=${k}`} className={cn("h-9 rounded-full border px-4 text-sm leading-9 font-medium whitespace-nowrap", tab === k ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong bg-white text-navy-800")}>{l}</Link>)}
      </div>
      {list.length ? (
        <ul className="grid gap-3">
          {list.map((a) => (
            <li key={a.assignment.id}>
              <Link href={`/student/assignments/${a.assignment.id}`} className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white p-5 hover:border-navy-800">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy-900">{a.assignment.title}</p>
                  <p className="text-sm text-muted">{a.courseTitle} · {a.assignment.deadline ? `Deadline ${formatDateTime(a.assignment.deadline)}` : "Tanpa deadline"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {a.overdue && <Badge tone="danger">Lewat deadline</Badge>}
                  {a.late && <Badge tone="warning">Terlambat</Badge>}
                  {a.closed && <Badge>Ditutup</Badge>}
                  <Badge tone={a.state === "not_started" ? "neutral" : a.state === "revision_required" ? "warning" : a.state === "submitted" ? "info" : "success"}>
                    {{ not_started: "Belum dikerjakan", submitted: "Dikumpulkan", reviewed: "Sudah dinilai", revision_required: "Perlu revisi", completed: "Selesai" }[a.state]}
                  </Badge>
                  {a.submission?.score != null && <Badge tone="gold">{a.submission.score}/{a.assignment.maxScore}</Badge>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Tidak ada tugas di sini" />
      )}
    </>
  );
}
