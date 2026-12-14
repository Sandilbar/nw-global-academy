import { ArticleDetail, articleDetailMetadata } from "@/components/public/article-pages";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  return articleDetailMetadata("news", (await params).slug);
}
export default async function Page({ params }: P) {
  return <ArticleDetail type="news" slug={(await params).slug} />;
}
