import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("text-cleaner");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

const TextCleanerClient = dynamic(() => import("./TextCleanerClient"), {
  loading: () => (
    <div className="h-[440px] animate-pulse rounded-[var(--radius-lg)] bg-[var(--color-surface-subtle)]" />
  ),
});
const Article = dynamic(() => import("./Article"));

export default function TextCleanerPage() {
  const tool = getToolRegistry().getById("text-cleaner");
  if (!tool) notFound();

  const jsonLd = buildToolJsonLd(tool);

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      eyebrow="Local text workflow studio"
      headerSize="compact"
      description="Paste text, run a cleanup action or build an ordered workflow, then copy or export the result. Supports Arabic, lists, extraction, and case conversion. Free and browser-local."
      article={
        <ToolContentCard
          title="Text cleanup workflows, ordering, privacy, and exports"
          description="How to combine transformations safely and review the result before replacing source text."
        >
          <Article />
        </ToolContentCard>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ToolContentCard className="p-3 sm:p-3">
        <TextCleanerClient />
      </ToolContentCard>
    </ToolPage>
  );
}
