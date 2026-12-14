import { getSettings } from "@/lib/settings";
import { getPageData } from "@/components/public/queries";
import { renderSection } from "@/components/public/sections";
import { buildMetadata } from "@/components/public/seo";

export async function generateMetadata() {
  const { page } = await getPageData("about");
  return buildMetadata({ title: page?.seoTitle || page?.title || "Tentang Kami", description: page?.seoDescription, path: "/about", image: page?.ogImageUrl });
}

export default async function About() {
  const [{ sections }, s] = await Promise.all([getPageData("about"), getSettings()]);
  return <>{await Promise.all(sections.map((sec, i) => renderSection(sec, s, i === 0)))}</>;
}
