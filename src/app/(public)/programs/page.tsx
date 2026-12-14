import { getSettings } from "@/lib/settings";
import { getPageData, listPublishedPrograms } from "@/components/public/queries";
import { PageIntro, renderSection } from "@/components/public/sections";
import { ProgramCard } from "@/components/public/cards";
import { Container } from "@/components/public/ui";
import { buildMetadata } from "@/components/public/seo";
import { EmptyState } from "@/components/ui/primitives";

export async function generateMetadata() {
  const { page } = await getPageData("programs");
  return buildMetadata({ title: page?.seoTitle || "Programs", description: page?.seoDescription, path: "/programs" });
}

export default async function Programs() {
  const [{ sections }, progs, s] = await Promise.all([getPageData("programs"), listPublishedPrograms(), getSettings()]);
  const intro = sections.find((x) => x.type === "page_intro");
  return (
    <>
      <PageIntro eyebrow={intro?.eyebrow ?? "Our Programs"} title={intro?.title ?? "Program"} subtitle={intro?.subtitle} />
      <Container className="py-16 lg:py-24">
        {progs.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{progs.map((p, i) => <ProgramCard key={p.id} p={p} index={i} />)}</div> : <EmptyState title="Program belum tersedia" />}
      </Container>
      {await Promise.all(sections.filter((x) => x.type !== "page_intro").map((sec) => renderSection(sec, s, false)))}
    </>
  );
}
