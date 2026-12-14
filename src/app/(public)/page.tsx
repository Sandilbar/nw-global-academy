import { getSettings } from "@/lib/settings";
import { getPageData } from "@/components/public/queries";
import { renderSection } from "@/components/public/sections";
import { buildMetadata, JsonLd, organizationJsonLd } from "@/components/public/seo";

export async function generateMetadata() {
  const [{ page }, s] = await Promise.all([getPageData("home"), getSettings()]);
  return buildMetadata({ title: page?.seoTitle || s.seoTitle, description: page?.seoDescription || s.seoDescription, path: "/", image: page?.ogImageUrl, absoluteTitle: true });
}

export default async function Home() {
  const [{ sections }, s] = await Promise.all([getPageData("home"), getSettings()]);
  const rendered = await Promise.all(sections.map((sec, i) => renderSection(sec, s, i === 0)));
  return (
    <>
      <JsonLd data={organizationJsonLd(s)} />
      {rendered}
    </>
  );
}
