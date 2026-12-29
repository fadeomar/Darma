import { getToolRegistry } from "@/features/tools";
import { absoluteUrl, buildToolBreadcrumbJsonLd, buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import { RecentToolTracker } from "@/features/tools/components/RecentToolTracker";
import MiniPaintFrame from "./MiniPaintFrame";
import MiniPaintAboutDialog from "./MiniPaintAboutDialog";
import MiniPaintAboutContent from "./MiniPaintAboutContent";

const tool = getToolRegistry().getById("mini-paint")!;
const title = `${tool.title} | Darma`;
const baseMetadata = buildToolMetadata(tool);
const image = {
  url: absoluteUrl("/minipaint/images/preview.jpg"),
  width: 1076,
  height: 722,
  alt: "miniPaint image editor with drawing tools, a canvas, and the layers panel",
};

export const metadata = {
  ...baseMetadata,
  title: { absolute: title },
  openGraph: { ...baseMetadata.openGraph, title, images: [image] },
  twitter: { ...baseMetadata.twitter, title, card: "summary_large_image", images: [image] },
} satisfies typeof baseMetadata;

const jsonLd = {
  ...buildToolJsonLd(tool),
  name: "miniPaint",
  applicationCategory: "MultimediaApplication",
  browserRequirements: "Requires JavaScript and HTML5 canvas support.",
  image: image.url,
  offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  featureList: ["Brush drawing", "Layer editing", "Image filters", "PNG and animated GIF export"],
};

export default function MiniPaintPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolBreadcrumbJsonLd(tool)).replace(/</g, "\\u003c") }} />
      <h1 className="sr-only">{tool.title}</h1>
      <RecentToolTracker id={tool.id} title={tool.title} href={tool.href} />
      <MiniPaintAboutDialog><MiniPaintAboutContent /></MiniPaintAboutDialog>
      <MiniPaintFrame />
    </>
  );
}
