import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { db } from "@/db";
import { pageSections, pages } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { SectionForm } from "@/components/admin/cms/section-form";
import { PAGE_PATHS, SECTION_TYPE_LABEL } from "@/components/admin/cms/options";
import { UUID_RE } from "@/components/admin/cms/server";
import { saveSection } from "../../../actions";

export const metadata = { title: "Edit Section" };

export default async function SectionEditorPage({ params }: { params: Promise<{ key: string; id: string }> }) {
  await requireStaff("website.manage");
  const { key, id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const [row] = await db
    .select({ s: pageSections, page: { id: pages.id, key: pages.key, title: pages.title } })
    .from(pageSections)
    .innerJoin(pages, eq(pages.id, pageSections.pageId))
    .where(and(eq(pageSections.id, id), eq(pages.key, key)))
    .limit(1);
  if (!row) notFound();
  const { s, page } = row;
  const publicPath = PAGE_PATHS[page.key];
  const anchor = typeof s.data?.anchor === "string" ? `#${s.data.anchor}` : "";

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={`Section: ${s.title || s.key}`}
        description={`${SECTION_TYPE_LABEL[s.type] ?? s.type} pada halaman ${page.title}.`}
        breadcrumb={[{ label: "Halaman", href: "/admin/pages" }, { label: page.title, href: `/admin/pages/${page.key}` }, { label: s.key }]}
        actions={
          publicPath && (
            <ButtonLink href={`${publicPath}${anchor}`} external variant="secondary">
              <ExternalLink className="size-4" /> Preview
            </ButtonLink>
          )
        }
      />
      <SectionForm
        action={saveSection.bind(null, s.id)}
        backHref={`/admin/pages/${page.key}`}
        section={{
          id: s.id,
          key: s.key,
          type: s.type,
          eyebrow: s.eyebrow,
          title: s.title,
          subtitle: s.subtitle,
          body: s.body,
          imageUrl: s.imageUrl,
          data: s.data ?? {},
          enabled: s.enabled,
        }}
      />
    </div>
  );
}
