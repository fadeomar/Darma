import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DateDifferenceClient from "./DateDifferenceClient";
import Article from "./Article";
import { getToolRegistry } from "@/features/tools";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import { ToolPage } from "@/features/tools/layouts";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("date-difference-calculator");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

export default function DateDifferenceCalculatorPage() {
  const tool = getToolRegistry().getById("date-difference-calculator");
  if (!tool) notFound();

  const jsonLd = buildToolJsonLd(tool);

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      headerSize="minimal"
      description="Compare two dates, calculate age or elapsed time, count working days, and find deadlines. Free, private and local to your browser."
      article={
        <ToolContentCard title="About date, duration, and workday calculations">
          <Article />
        </ToolContentCard>
      }
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <DateDifferenceClient />
    </ToolPage>
  );
}
