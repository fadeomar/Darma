import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SurfaceCard from "@/components/ui/SurfaceCard";
import { getToolRegistry } from "@/features/tools";
import { NextToolSuggestions } from "@/features/tools/components/NextToolSuggestions";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import Article from "./Article";
import ImageCompressorClient from "./ImageCompressorClient";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("image-compressor-resizer");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

export default function ImageCompressorPage() {
  const tool = getToolRegistry().getById("image-compressor-resizer");
  if (!tool) notFound();

  return (
    <ToolPage
      tool={tool}
      headerSize="minimal"
      description="Make images smaller, resize them or change their format. Free, with no sign-up and no watermark."
      article={
        <SurfaceCard className="p-4 sm:p-8">
          <Article />
        </SurfaceCard>
      }
      related={
        <NextToolSuggestions
          toolIds={[
            "image-converter",
            "image-metadata-remover",
            "mini-paint",
            "favicon-app-icon-generator",
            "aspect-ratio-calculator",
            "og-image-generator",
            "responsive-image-srcset-generator",
          ]}
        />
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }}
      />
      <ImageCompressorClient />
    </ToolPage>
  );
}
