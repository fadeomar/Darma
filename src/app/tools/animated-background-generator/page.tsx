import type { Metadata } from "next";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import AnimatedBackgroundClient from "./AnimatedBackgroundClient";
import { getToolRegistry } from "@/features/tools";
import ToolPageShell from "@/features/tools/ui/ToolPageShell";

const metadataTool = getToolRegistry().getById("animated-background-generator")!;
export const metadata: Metadata = buildToolMetadata(metadataTool);

export default function AnimatedBackgroundPage() {
  const tool = getToolRegistry().getById("animated-background-generator");

  if (!tool) return null;

  return (
    <ToolPageShell
      tool={tool}
      intro={
        <p className="max-w-2xl text-sm leading-7 text-[var(--color-text-secondary)]">
          Build deterministic animated backgrounds behind real interface previews, review motion and paint-cost checks, save a reopenable project, and export deployment-ready HTML, CSS, React, tokens, reports, or a complete production pack.
        </p>
      }
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)).replace(/</g, "\\u003c") }} />
      <AnimatedBackgroundClient />
    </ToolPageShell>
  );
}
