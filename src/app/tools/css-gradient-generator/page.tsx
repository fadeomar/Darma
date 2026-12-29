import { getToolRegistry } from "@/features/tools/registry";
import type { Metadata } from "next";
import { buildToolBreadcrumbJsonLd, buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import dynamic from "next/dynamic";

const metadataTool = getToolRegistry().getById("css-gradient-generator")!;
export const metadata: Metadata = buildToolMetadata(metadataTool, {
  keywords: [
    "css gradient generator",
    "oklch gradient generator",
    "oklab gradient generator",
    "css hdr gradient",
    "linear gradient generator",
    "radial gradient generator",
    "conic gradient generator",
    "css color 4",
    "css color 5",
    "gradient layers",
    "color stops",
  ],
  openGraph: {
    title: "Free CSS Gradient Generator — OKLCH, Layers and Production Exports",
    description: "Design modern CSS gradients visually, stack layers, tune color stops and hints, then copy fallback CSS, CSS variables, React style, and design tokens.",
  },
});

const CssGradientGeneratorClient = dynamic(() => import("./CssGradientGeneratorClient"), {
  loading: () => <div className="min-h-[calc(100dvh-74px)] animate-pulse bg-[var(--color-surface-subtle)]" />,
});

const Article = dynamic(() => import("./Article"));

export default function CssGradientGeneratorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(metadataTool)).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolBreadcrumbJsonLd(metadataTool)).replace(/</g, "\\u003c") }} />
      <CssGradientGeneratorClient />
      <Article />
    </>
  );
}
