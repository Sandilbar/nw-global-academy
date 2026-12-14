import { requireStudent } from "@/lib/auth/session";
import { StudentShell } from "../_components/student-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Student Portal", template: "%s · Student Portal" }, robots: { index: false } };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStudent();
  return <StudentShell name={s.student.fullName} code={s.student.studentCode} photo={s.student.photoUrl}>{children}</StudentShell>;
}
