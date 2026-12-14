import Link from "next/link";
import { requirePortalStudent } from "../../_lib/guard";
import { getStudentAccess } from "@/lib/access";
import { getStudentAssessments } from "../../_lib/queries";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Quiz & Ujian" };
const WIN = { open: ["Dibuka", "success"], upcoming: ["Segera", "info"], ended: ["Berakhir", "neutral"], closed: ["Ditutup", "neutral"] } as const;

export default async function Assessments() {
  const me = await requirePortalStudent();
  const list = await getStudentAssessments(await getStudentAccess(me.student.id));
  return (
    <>
      <PageHeader title="Quiz & Ujian" description="Kerjakan quiz, placement test, dan ujian level." />
      {list.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((a) => (
            <li key={a.assessment.id}>
              <Link href={`/student/assessments/${a.assessment.id}`} className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 hover:border-navy-800">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-navy-900">{a.assessment.title}</p>
                  <Badge tone={WIN[a.window][1]}>{WIN[a.window][0]}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted">{a.courseTitle} · {a.questionCount} soal{a.assessment.timeLimitMinutes ? ` · ${a.assessment.timeLimitMinutes} menit` : ""}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-4 text-xs">
                  {a.inProgress && <Badge tone="warning">Sedang dikerjakan</Badge>}
                  {a.awaiting && <Badge tone="info">Menunggu penilaian</Badge>}
                  {a.best && <Badge tone={a.best.passed ? "success" : "danger"}>Nilai terbaik {Math.round(a.best.percent ?? 0)}%</Badge>}
                  {a.assessment.availableUntil && a.window !== "ended" && <span className="text-muted">Sampai {formatDateTime(a.assessment.availableUntil)}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Belum ada quiz" description="Quiz dan ujian akan muncul di sini saat dipublikasikan tutor." />
      )}
    </>
  );
}
