import { getTechnology, getTechnologyCategoryLabel } from "@/features/technologies";
import { atlasOgContentType, atlasOgSize, createAtlasOgImage } from "@/features/visuals/og/createAtlasOgImage";

export const alt = "Darma technology page";
export const size = atlasOgSize;
export const contentType = atlasOgContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = getTechnology(slug);
  return createAtlasOgImage({
    eyebrow: item ? getTechnologyCategoryLabel(item.category) : "Technologies",
    title: item?.name ?? "Darma Technologies",
    description: item?.summary ?? "What a technology is for, when to avoid it, and how to start.",
    labels: ["When to use it", "Limits", "Examples"],
    symbol: "{ }",
    accent: "mixed",
  });
}
