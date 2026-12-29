import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import TimecodeCalculator from "./TimecodeCalculator";

const toolId = "timecode-calculator";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function TimecodeCalculatorPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Convert a cut point in an editing timeline to a frame number.",
          "Subtract two timecodes to find a clip’s duration in frames.",
          "Check the drop-frame label for a broadcast delivery at 29.97 or 59.94 fps.",
        ]}
        steps={[
          "Choose a frame rate and the convert, add or subtract operation.",
          "Enter timecodes or whole frame counts. Use a semicolon before frames for drop-frame timecode.",
          "Read the result as timecode, frames and elapsed seconds. Copy the timecode when needed.",
        ]}
        limits="Inputs share one frame rate. Results are signed and do not wrap at 24 hours. The tool accepts up to 100,000,000 frames in either direction."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <TimecodeCalculator />
    </ToolPage>
  );
}
