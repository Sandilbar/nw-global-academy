import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Trash2 } from "lucide-react";
import { db } from "@/db";
import { assignments, courses } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm";
import { Card, PageHeader } from "@/components/ui/primitives";
import { workInScope } from "@/components/admin/learning/server/scope";
import { deleteAssignmentAction, saveAssignmentAction } from "../actions";
import { AssignmentForm } from "../assignment-form";
import { workOptions } from "../options";

export default async function EditAssignment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaff("assignments.manage");
  const o = await workOptions(me);
  const [row] = await db.select({ a: assignments, c: courses }).from(assignments).innerJoin(courses, eq(courses.id, assignments.courseId)).where(eq(assignments.id, id)).limit(1);
  if (!row || !workInScope(o.scope, row.c, row.a.classId)) notFound();
  return (
    <>
      <PageHeader title={row.a.title} breadcrumb={[{ label: "Tugas", href: "/admin/assignments" }, { label: "Edit" }]} actions={<><Link href={`/admin/submissions?assignment=${id}`} className={buttonClass("secondary", "sm")}>Lihat pengumpulan</Link><ConfirmAction action={deleteAssignmentAction.bind(null, id)} label={<><Trash2 className="size-4" />Hapus</>} title="Hapus tugas?" variant="danger" size="sm" redirectTo="/admin/assignments" /></>} />
      <Card className="p-6"><AssignmentForm action={saveAssignmentAction.bind(null, id)} {...o} value={row.a} /></Card>
    </>
  );
}
