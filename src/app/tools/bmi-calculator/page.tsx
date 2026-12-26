import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SurfaceCard from "@/components/ui/SurfaceCard";
import { getToolRegistry } from "@/features/tools";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import { ToolPage } from "@/features/tools/layouts";
import Article from "./Article";
import BmiCalculator from "./BmiCalculator";
import "./bmi.css";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("bmi-calculator");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

export default function BmiCalculatorPage() {
  const tool = getToolRegistry().getById("bmi-calculator");
  if (!tool) notFound();

  return (
    <ToolPage
      tool={tool}
      headerSize="minimal"
      description="Work out your body mass index from your height and weight."
      intro={
        <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
          <strong className="text-[var(--color-text-primary)]">For adults aged 20 and over.</strong>{" "}
          Not suitable during pregnancy, or if you have or think you may have an eating disorder.
        </p>
      }
      article={
        <SurfaceCard className="bmi-theme bmi-article p-4 sm:p-8">
          <Article />
        </SurfaceCard>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }}
      />
      <BmiCalculator />
    </ToolPage>
  );
}
