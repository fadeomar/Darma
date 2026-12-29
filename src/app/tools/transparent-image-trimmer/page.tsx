import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import RasterTool from "../_shared/raster-tools/RasterTool";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";

const toolId = "transparent-image-trimmer";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function TransparentImageTrimmerPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Crop empty space around a PNG logo so it aligns with text on a website.",
          "Trim a game sprite to its visible pixels before adding it to an atlas.",
          "Give an exported icon an even transparent margin with the padding control.",
        ]}
        steps={[
          "Choose, drop or paste a static PNG image.",
          "Check the crop outline and output dimensions. Add transparent padding if needed.",
          "Download the trimmed PNG.",
        ]}
        limits="Only fully transparent borders are trimmed. Partially transparent pixels stay in the image. Files up to 20 MB, 12 megapixels and 4,096 pixels per side are supported."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <RasterTool mode="trim" />
    </ToolPage>
  );
}
