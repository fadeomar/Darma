import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import RasterTool from "../_shared/raster-tools/RasterTool";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";

const toolId = "image-splitter";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function ImageSplitterPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Create a carousel from one wide banner. Choose one row and a column for each slide.",
          "Slice a regularly spaced sprite sheet into separate images for a game or website.",
          "Save sections of a large illustration as separate files for sharing or printing.",
        ]}
        steps={[
          "Choose, drop or paste a PNG or JPEG image.",
          "Set the number of rows and columns. The preview shows where the cuts fall.",
          "Choose a tile and download its PNG, or download all tiles in a ZIP. Filenames follow row-column order from the top left.",
        ]}
        limits="The tool covers every source pixel without resizing, so tiles can differ by one pixel. PNG exports keep transparency. Files up to 20 MB, 12 megapixels and 4,096 pixels per side are supported."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <RasterTool mode="split" />
    </ToolPage>
  );
}
