import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTechnologies, getTechnology } from "@/features/technologies";
import { TechnologyPageView } from "@/features/technologies/components/TechnologyPageView";
import { absoluteUrl } from "@/features/tools/seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return getTechnologies().map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = getTechnology(slug);
  if (!item) return {};
  const title = `${item.seo.title} | Darma`;
  return {
    title,
    description: item.summary,
    keywords: item.seo.keywords,
    alternates: { canonical: `/technologies/${item.slug}` },
    openGraph: { title: item.seo.title, description: item.summary, url: absoluteUrl(`/technologies/${item.slug}`), type: "article", publishedTime: item.publishedAt, modifiedTime: item.updatedAt },
    twitter: { card: "summary_large_image", title: item.seo.title, description: item.summary },
  };
}

export default async function TechnologyPage({ params }: Props) {
  const { slug } = await params;
  const item = getTechnology(slug);
  if (!item) notFound();
  return <TechnologyPageView technology={item} />;
}
