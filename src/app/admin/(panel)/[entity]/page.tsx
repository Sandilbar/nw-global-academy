import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { getEntity } from "@/lib/crud/registry";
import { listEntity } from "@/lib/crud/query";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Pagination, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";

type P = { params: Promise<{ entity: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: P) {
  return { title: getEntity((await params).entity)?.title ?? "Admin" };
}

export default async function EntityList({ params, searchParams }: P) {
  const e = getEntity((await params).entity);
  if (!e) notFound();
  await requireStaff(e.perm);
  const s = await searchParams;
  const q = sp(s, "q");
  const status = sp(s, "status");
  const { page, perPage, offset } = getPage(s, 25);
  const [{ rows, total }, opts] = await Promise.all([listEntity(e, { q, status, limit: perPage, offset }), e.loadOptions?.() ?? Promise.resolve({} as Record<string, { value: string; label: string }[]>)]);
  const optLabel = (key: string, v: unknown) => {
    const f = e.fields.find((x) => x.name === key);
    const list = f?.options ?? (f?.optionsKey ? opts[f.optionsKey] : []) ?? [];
    return list.find((o) => o.value === v)?.label ?? (v ? String(v) : "–");
  };
  const cell = (c: (typeof e.columns)[number], r: Record<string, unknown>) => {
    const v = r[c.key];
    switch (c.kind) {
      case "status": return <StatusBadge status={String(v)} />;
      case "bool": return v ? <Badge tone="success">Ya</Badge> : <Badge>Tidak</Badge>;
      case "date": return v ? formatDate(v as Date) : "–";
      case "datetime": return v ? formatDateTime(v as Date) : "–";
      case "option": return optLabel(c.key, v);
      // eslint-disable-next-line @next/next/no-img-element
      case "image": return v ? <img src={String(v)} alt="" className="size-10 rounded-lg object-cover" /> : null;
      default: {
        const f = e.fields.find((x) => x.name === c.key);
        if (f?.options) return optLabel(c.key, v);
        return v == null || v === "" ? "–" : String(v).slice(0, 90);
      }
    }
  };
  return (
    <>
      <PageHeader title={e.title} description={e.description} actions={!e.readOnly && !e.noCreate ? <Link href={`/admin/${e.key}/new`} className={buttonClass("primary")}><Plus className="size-4" />Tambah {e.singular}</Link> : undefined} />
      <form className="mb-4 flex flex-wrap gap-2">
        {e.search && (
          <div className="relative min-w-60 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={q} placeholder="Cari…" className="h-10 w-full rounded-xl border border-line-strong bg-white pr-3 pl-9 text-sm" />
          </div>
        )}
        {e.statusFilter && (
          <select name="status" defaultValue={status ?? ""} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm">
            <option value="">Semua status</option>
            {e.statusFilter.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        )}
        {(e.search || e.statusFilter) && <button className={buttonClass("secondary", "md", "h-10")}>Terapkan</button>}
      </form>
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr>{e.columns.map((c) => <Th key={c.key}>{c.label}</Th>)}<Th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={String(r.id)} className="hover:bg-sky-50/40">
                  {e.columns.map((c, i) => <Td key={c.key} className={i === 0 || (i === 1 && e.columns[0].kind === "image") ? "font-medium text-navy-900" : undefined}>{cell(c, r)}</Td>)}
                  <Td className="text-right"><Link href={`/admin/${e.key}/${r.id}`} className="text-sm font-semibold text-royal-600 hover:underline">{e.readOnly ? "Detail" : "Edit"}</Link></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <EmptyState title={q || status ? "Tidak ada data yang cocok" : `Belum ada ${e.singular}`} />
      )}
      <div className="mt-4"><Pagination page={page} perPage={perPage} total={total} basePath={`/admin/${e.key}`} params={{ q, status }} /></div>
    </>
  );
}
