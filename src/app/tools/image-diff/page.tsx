import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import ImageDiff from "./ImageDiff";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";

const toolId = "image-diff";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function ImageDiffPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Compare a webpage before and after a design change.",
          "Overlay exports to check alignments.",
          "Share a PNG heatmap that highlights changed pixels.",
        ]}
        steps={[
          "Choose a first and second PNG or JPEG image.",
          "Pick a view and adjust alignment or threshold.",
          "Read the changed-pixel count and download the PNG heatmap.",
        ]}
        limits="Top left and center keep the original dimensions and pad the shared frame with transparency. Scaling fits the second image to the first image’s exact dimensions. Inputs are static, up to 20 MB and 4,096 pixels per side, and the comparison frame supports up to 8 megapixels."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <ImageDiff />
    </ToolPage>
  );
}
