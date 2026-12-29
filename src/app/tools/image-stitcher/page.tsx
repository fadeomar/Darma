import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import ImageStitcher from "./ImageStitcher";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";

const toolId = "image-stitcher";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function ImageStitcherPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Stack screenshots into a single image.",
          "Place product photos side by side for a listing.",
          "Join graphic panels into a transparent PNG strip.",
        ]}
        steps={[
          "Choose or drop PNG or JPEG images.",
          "Reorder them and set direction, alignment, spacing and background.",
          "Review the preview and download a PNG or JPEG.",
        ]}
        limits="Choose up to 10 static PNG or JPEG images, up to 20 MB and 12 megapixels each and 24 megapixels combined. Oversized results scale to fit 4,096 pixels per side and 12 megapixels. JPEG fills transparent areas."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <ImageStitcher />
    </ToolPage>
  );
}
