import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, LayoutTemplate, Pencil } from "lucide-react";
import { db } from "@/db";
import { pageSections, pages } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { ActionButton } from "@/components/admin/cms/action-button";
import { ImageField } from "@/components/admin/cms/image-field";
import { PAGE_PATHS, SECTION_TYPE_LABEL } from "@/components/admin/cms/options";
import { moveSection, savePageSeo, toggleSection } from "../actions";

export const metadata = { title: "Edit Halaman" };

export default async function PageEditor({ params }: { params: Promise<{ key: string }> }) {
  await requireStaff("website.manage");
  const { key } = await params;
  if (!/^[a-z0-9_-]{1,40}$/.test(key)) notFound();
  const [page] = await db.select().from(pages).where(eq(pages.key, key)).limit(1);
  if (!page) notFound();
  const sections = await db.select().from(pageSections).where(eq(pageSections.pageId, page.id)).orderBy(asc(pageSections.sortOrder), asc(pageSections.key));
  const publicPath = PAGE_PATHS[page.key];

  return (
    <div>
      <PageHeader
        title={page.title}
        description="Atur SEO halaman dan susunan section yang tampil di website."
        breadcrumb={[{ label: "Halaman", href: "/admin/pages" }, { label: page.title }]}
        actions={
          publicPath && (
            <ButtonLink href={publicPath} external variant="secondary">
              <ExternalLink className="size-4" /> Preview halaman
            </ButtonLink>
          )
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="order-2 xl:order-1">
          <CardHeader title="Section halaman" description="Section tampil berurutan dari atas ke bawah. Section yang disembunyikan tidak dirender di website." />
          {sections.length === 0 ? (
            <EmptyState icon={<LayoutTemplate className="size-5" />} title="Belum ada section" description="Halaman ini belum memiliki section." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th className="w-12">#</Th>
                  <Th>Section</Th>
                  <Th>Tipe</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {sections.map((s, i) => (
                  <tr key={s.id} className={s.enabled ? "" : "bg-paper/70"}>
                    <Td className="text-muted">{i + 1}</Td>
                    <Td>
                      <Link href={`/admin/pages/${page.key}/sections/${s.id}`} className="font-medium text-navy-900 hover:text-royal-600">
                        {s.title || s.eyebrow || s.key}
                      </Link>
                      <p className="text-xs text-muted">kunci: {s.key}</p>
                    </Td>
                    <Td>
                      <Badge tone="navy">{SECTION_TYPE_LABEL[s.type] ?? s.type}</Badge>
                    </Td>
                    <Td>{s.enabled ? <Badge tone="success">Tampil</Badge> : <Badge>Disembunyikan</Badge>}</Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1">
                        <ActionButton action={moveSection.bind(null, s.id, "up")} iconOnly title="Naikkan" disabled={i === 0} quiet>
                          <ArrowUp className="size-4" />
                        </ActionButton>
                        <ActionButton action={moveSection.bind(null, s.id, "down")} iconOnly title="Turunkan" disabled={i === sections.length - 1} quiet>
                          <ArrowDown className="size-4" />
                        </ActionButton>
                        <ActionButton action={toggleSection.bind(null, s.id)} iconOnly title={s.enabled ? "Sembunyikan" : "Tampilkan"}>
                          {s.enabled ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </ActionButton>
                        <ButtonLink href={`/admin/pages/${page.key}/sections/${s.id}`} variant="secondary" size="sm">
                          <Pencil className="size-4" /> Edit
                        </ButtonLink>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="order-1 xl:order-2">
          <CardHeader title="Pengaturan & SEO" description="Ditampilkan di tab browser dan hasil pencarian Google." />
          <ActionForm action={savePageSeo.bind(null, page.id)} className="grid gap-4 p-5">
            <Input name="title" label="Judul halaman" required maxLength={120} defaultValue={page.title} />
            <Input name="seoTitle" label="Judul SEO" maxLength={120} defaultValue={page.seoTitle ?? ""} hint="Disarankan ≤ 60 karakter. Kosongkan untuk memakai judul halaman." />
            <Textarea name="seoDescription" label="Deskripsi SEO" rows={4} maxLength={300} defaultValue={page.seoDescription ?? ""} hint="Disarankan 120–160 karakter." />
            <ImageField name="ogImageUrl" label="Gambar berbagi (Open Graph)" defaultUrl={page.ogImageUrl} hint="Tampil saat tautan dibagikan di WhatsApp/media sosial. Rasio ideal 1200×630." />
            <div>
              <SubmitButton pendingText="Menyimpan…">Simpan pengaturan</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
