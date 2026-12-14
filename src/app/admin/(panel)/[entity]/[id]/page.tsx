import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { getEntity } from "@/lib/crud/registry";
import { getEntityRow, resolveFields } from "@/lib/crud/query";
import { toFormValues } from "@/lib/crud/parse";
import { deleteEntityAction, saveEntityAction } from "@/lib/crud/actions";
import { requireStaff } from "@/lib/auth/session";
import { CrudForm } from "@/components/admin/crud/crud-form";
import { ConfirmAction } from "@/components/ui/confirm";
import { Card, PageHeader } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export default async function EntityEdit({ params }: { params: Promise<{ entity: string; id: string }> }) {
  const { entity, id } = await params;
  const e = getEntity(entity);
  if (!e || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireStaff(e.perm);
  const row = await getEntityRow(e, id);
  if (!row) notFound();
  const [opts, extra] = await Promise.all([e.loadOptions?.() ?? {}, e.loadExtra?.(id) ?? {}]);
  const values = { ...toFormValues(e.fields, row), ...extra };
  const pub = e.publicPath?.(row);
  const label = String(row.title ?? row.name ?? row.question ?? row.label ?? row.action ?? e.singular);
  return (
    <>
      <PageHeader
        title={label}
        breadcrumb={[{ label: e.title, href: `/admin/${e.key}` }, { label: e.readOnly ? "Detail" : "Edit" }]}
        description={row.updatedAt ? `Terakhir diubah ${formatDateTime(row.updatedAt as Date)}` : row.createdAt ? formatDateTime(row.createdAt as Date) : undefined}
        actions={
          <>
            {pub && <Link href={pub} target="_blank" className={buttonClass("secondary", "sm")}><ExternalLink className="size-4" />Lihat</Link>}
            {!e.readOnly && !e.noDelete && <ConfirmAction action={deleteEntityAction.bind(null, e.key, id)} label={<><Trash2 className="size-4" />Hapus</>} title={`Hapus ${e.singular}?`} description="Data yang dihapus tidak bisa dikembalikan." confirmLabel="Hapus" variant="danger" size="sm" redirectTo={`/admin/${e.key}`} />}
          </>
        }
      />
      <Card className="p-6">
        <CrudForm action={saveEntityAction.bind(null, e.key, id)} fields={resolveFields(e.fields, opts)} values={values} readOnly={e.readOnly} />
        {e.readOnly && row.metadata ? <pre className="mt-6 overflow-auto rounded-xl bg-paper p-4 text-xs">{JSON.stringify(row.metadata, null, 2)}</pre> : null}
      </Card>
    </>
  );
}
