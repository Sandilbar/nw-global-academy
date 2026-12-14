import { notFound } from "next/navigation";
import { getEntity } from "@/lib/crud/registry";
import { resolveFields } from "@/lib/crud/query";
import { toFormValues } from "@/lib/crud/parse";
import { saveEntityAction } from "@/lib/crud/actions";
import { requireStaff } from "@/lib/auth/session";
import { CrudForm } from "@/components/admin/crud/crud-form";
import { Card, PageHeader } from "@/components/ui/primitives";

export default async function EntityNew({ params }: { params: Promise<{ entity: string }> }) {
  const e = getEntity((await params).entity);
  if (!e || e.readOnly || e.noCreate) notFound();
  await requireStaff(e.perm);
  const opts = (await e.loadOptions?.()) ?? {};
  const defaults = toFormValues(e.fields, null);
  for (const f of e.fields) {
    if (f.name === "status" && f.options) defaults.status = f.options[0].value;
    if (f.type === "select" && f.required && f.options && !defaults[f.name]) defaults[f.name] = f.options[0].value;
    if (["showOnWebsite", "enabled"].includes(f.name)) defaults[f.name] = true;
  }
  return (
    <>
      <PageHeader title={`Tambah ${e.singular}`} breadcrumb={[{ label: e.title, href: `/admin/${e.key}` }, { label: "Baru" }]} />
      <Card className="p-6">
        <CrudForm action={saveEntityAction.bind(null, e.key, null)} fields={resolveFields(e.fields, opts)} values={defaults} redirectTo={`/admin/${e.key}`} />
      </Card>
    </>
  );
}
