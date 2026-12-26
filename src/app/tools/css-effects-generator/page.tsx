import type { Metadata } from "next";
import { notFound } from "next/navigation";
import dynamic from "next/dynamic";
import { getToolRegistry } from "@/features/tools";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import { ToolPage } from "@/features/tools/layouts";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("css-effects-generator");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

const CssEffectsGeneratorClient = dynamic(() => import("./CssEffectsGeneratorClient"), {
  loading: () => <div className="h-[860px] animate-pulse rounded-[var(--radius-lg)] bg-[var(--color-surface-subtle)] dark:bg-[var(--color-code-surface)]" />,
});
const Article = dynamic(() => import("./Article"));

export default function CssEffectsGeneratorPage() {
  const tool = getToolRegistry().getById("css-effects-generator");
  if (!tool) notFound();

  const jsonLd = buildToolJsonLd(tool);

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      intro={
        <p className="max-w-2xl text-sm leading-7 text-[var(--color-text-secondary)]">
          Make borders, boxes, circles, transitions, text effects, mesh gradients, noise and moving waves, then copy CSS that works without a library.
        </p>
      }
      article={
        <ToolContentCard title="About these CSS effects">
          <Article />
        </ToolContentCard>
      }
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ToolContentCard title="CSS Effects Generator" description="Choose an effect, change it and copy the code.">
        <CssEffectsGeneratorClient />
      </ToolContentCard>
    </ToolPage>
  );
}
