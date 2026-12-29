import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import CronExpressionBuilder from "./CronExpressionBuilder";

const toolId = "cron-expression-builder";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function CronExpressionBuilderPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Schedule a weekday maintenance job in its actual time zone.",
          "Check whether a monthly backup matches day-of-month or day-of-week rules.",
          "Preview runs around daylight-saving changes before applying a schedule.",
        ]}
        steps={[
          "Choose a preset, edit the five fields or paste a cron expression.",
          "Review the field errors and the plain-language schedule.",
          "Choose a time zone, preview the next runs, then copy the expression.",
        ]}
        limits="Follows the rules of Vixie cron, the version most Linux systems are based on. If you set both day of month and day of week, a run needs only one of them to match. If either starts with *, both must match. When clocks go forward, times that do not exist are skipped. When clocks go back, a repeated time is shown twice. Your scheduler may treat clock changes differently. The preview looks up to eight years ahead. Seconds fields and Quartz symbols are not supported."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <CronExpressionBuilder />
    </ToolPage>
  );
}
