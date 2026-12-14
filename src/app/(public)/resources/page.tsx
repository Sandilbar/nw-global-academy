import { ArticleList, articleListMetadata } from "@/components/public/article-pages";

export const generateMetadata = () => articleListMetadata("resource");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ArticleList type="resource" searchParams={await searchParams} />;
}
