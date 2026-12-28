import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import SvgOptimizer from "./SvgOptimizer";

const toolId = "svg-optimizer";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function SvgOptimizerPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Shrink an icon or illustration before adding it to a website.",
          "Compare a vector asset before and after rounding coordinates.",
          "Copy optimized SVG for use in a design or development workflow.",
        ]}
        steps={[
          "Paste SVG code, choose a file or drop it onto the tool.",
          "Set number precision and optionally choose readable formatting.",
          "Optimize, compare the previews and sizes, then copy the code or download the SVG.",
        ]}
        limits="Works with static SVG up to 512 KB. Supports common gradients, masks, filters, clip paths, viewBox and local IDs. Scripts, external resources, embedded images, style sheets and animated SVG are unsupported. Lower precision may change fine details. A readable export may be larger."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <SvgOptimizer />
    </ToolPage>
  );
}
