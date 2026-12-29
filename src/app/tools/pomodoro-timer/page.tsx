import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import { ToolPage } from "@/features/tools/layouts";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";
import Article from "./Article";
import PomodoroTimerClient from "./PomodoroTimerClient";

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("pomodoro-timer");
  if (!tool) return {};
  return buildToolMetadata(tool);
}

export default function PomodoroTimerPage() {
  const tool = getToolRegistry().getById("pomodoro-timer");
  if (!tool) notFound();

  const jsonLd = buildToolJsonLd(tool);

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      headerSize="minimal"
      description="Focus, take a break, repeat. Free, no account, and your sessions stay in this browser."
      article={
        <ToolContentCard title="Using the Pomodoro timer">
          <Article />
        </ToolContentCard>
      }
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PomodoroTimerClient />
    </ToolPage>
  );
}
