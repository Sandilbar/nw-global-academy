import Link from "next/link";
import { asc, ilike, or, sql } from "drizzle-orm";
import { ExternalLink, Navigation, PanelsTopLeft, Pencil } from "lucide-react";
import { db } from "@/db";
import { pageSections, pages } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { formatDateTime } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Pagination, Table, Td, Th } from "@/components/ui/primitives";
import { FilterBar } from "@/components/admin/cms/filter-bar";
import { PAGE_PATHS } from "@/components/admin/cms/options";
import { likeTerm } from "@/components/admin/cms/server";

export const metadata = { title: "Halaman Website" };

export default async function PagesIndex({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("website.manage");
  const params = await searchParams;
  const q = sp(params, "q");
  const { page, perPage, offset } = getPage(params, 20);
  const where = q ? or(ilike(pages.title, likeTerm(q)), ilike(pages.key, likeTerm(q))) : undefined;

  const [rows, [{ n: total }]] = await Promise.all([
    db
      .select({
        id: pages.id,
        key: pages.key,
        title: pages.title,
        seoTitle: pages.seoTitle,
        updatedAt: pages.updatedAt,
        total: sql<number>`(select count(*)::int from ${pageSections} where ${pageSections.pageId} = ${pages.id})`,
        enabled: sql<number>`(select count(*)::int from ${pageSections} where ${pageSections.pageId} = ${pages.id} and ${pageSections.enabled})`,
      })
      .from(pages)
      .where(where)
      .orderBy(sql`array_position(array['home','about','programs','resources','news','contact'], ${pages.key})`, asc(pages.key))
      .limit(perPage)
      .offset(offset),
    db.select({ n: sql<number>`count(*)::int` }).from(pages).where(where),
  ]);

  return (
    <div>
      <PageHeader
        title="Halaman Website"
        description="Atur SEO dan section pada halaman publik: tampilkan/sembunyikan, ubah urutan, dan edit isi."
        breadcrumb={[{ label: "Website" }, { label: "Halaman" }]}
        actions={
          <ButtonLink href="/admin/pages/navigation" variant="secondary">
            <Navigation className="size-4" /> Kelola navigasi
          </ButtonLink>
        }
      />
      <Card>
        <FilterBar basePath="/admin/pages" values={{ q }} fields={[{ type: "search", name: "q", placeholder: "Cari halaman…" }]} />
        {rows.length === 0 ? (
          <EmptyState icon={<PanelsTopLeft className="size-5" />} title="Halaman tidak ditemukan" description={q ? `Tidak ada halaman yang cocok dengan “${q}”.` : "Belum ada halaman. Jalankan seed database."} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Halaman</Th>
                <Th>URL publik</Th>
                <Th>Section</Th>
                <Th>Judul SEO</Th>
                <Th>Diperbarui</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-paper/60">
                  <Td>
                    <Link href={`/admin/pages/${p.key}`} className="font-medium text-navy-900 hover:text-royal-600">
                      {p.title}
                    </Link>
                    <p className="text-xs text-muted">kunci: {p.key}</p>
                  </Td>
                  <Td>
                    <code className="rounded bg-sky-50 px-1.5 py-0.5 text-xs text-navy-800">{PAGE_PATHS[p.key] ?? "—"}</code>
                  </Td>
                  <Td>
                    <Badge tone={p.enabled === p.total ? "success" : "warning"}>
                      {p.enabled}/{p.total} tampil
                    </Badge>
                  </Td>
                  <Td className="max-w-xs truncate text-muted">{p.seoTitle || "— (memakai judul halaman)"}</Td>
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(p.updatedAt)}</Td>
                  <Td>
                    <div className="flex justify-end gap-1.5">
                      {PAGE_PATHS[p.key] && (
                        <ButtonLink href={PAGE_PATHS[p.key]} external variant="ghost" size="sm" title="Lihat halaman publik">
                          <ExternalLink className="size-4" /> Preview
                        </ButtonLink>
                      )}
                      <ButtonLink href={`/admin/pages/${p.key}`} variant="secondary" size="sm">
                        <Pencil className="size-4" /> Edit
                      </ButtonLink>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} perPage={perPage} total={total} basePath="/admin/pages" params={{ q }} />
      </Card>
    </div>
  );
}
