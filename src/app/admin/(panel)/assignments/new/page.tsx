import { requireStaff } from "@/lib/auth/session";
import { Card, PageHeader } from "@/components/ui/primitives";
import { saveAssignmentAction } from "../actions";
import { AssignmentForm } from "../assignment-form";
import { workOptions } from "../options";

export default async function NewAssignment() {
  const me = await requireStaff("assignments.manage");
  const o = await workOptions(me);
  return (
    <>
      <PageHeader title="Buat tugas" breadcrumb={[{ label: "Tugas", href: "/admin/assignments" }, { label: "Baru" }]} />
      <Card className="p-6"><AssignmentForm action={saveAssignmentAction.bind(null, null)} {...o} redirectTo="/admin/assignments" /></Card>
    </>
  );
}
