import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { NextToolSuggestions } from "@/features/tools/components/NextToolSuggestions";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("qr-code");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

const QRCodeClient = dynamic(() => import("./QRCodeClient"), {
  loading: () => (
    <div className="min-h-[720px] animate-pulse rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]" />
  ),
});
const Article = dynamic(() => import("./Article"));

export default function QRCodePage() {
  const tool = getToolRegistry().getById("qr-code");
  if (!tool) notFound();

  const jsonLd = buildToolJsonLd(tool);

  return (
    <ToolPage
      tool={tool}
      maxWidth="full"
      headerSize="minimal"
      description=""
      article={
        <ToolContentCard title="How to create and share a QR code">
          <Article />
        </ToolContentCard>
      }
      related={
        <NextToolSuggestions toolIds={["favicon-app-icon-generator", "og-image-generator", "meta-tag-generator", "image-converter"]} />
      }
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <QRCodeClient />
    </ToolPage>
  );
}
