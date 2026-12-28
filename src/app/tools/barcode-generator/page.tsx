import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import BarcodeGenerator from "./BarcodeGenerator";

const toolId = "barcode-generator";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function BarcodeGeneratorPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Create Code 128 labels for existing inventory or work orders.",
          "Turn an existing retail identifier into EAN-13 or UPC-A artwork for packaging.",
          "Make separate barcode files for a list of labels in one ZIP.",
        ]}
        steps={[
          "Choose a barcode type and enter an existing value or one per batch line.",
          "Review the preview, check digit and optional appearance settings.",
          "Download an individual PNG or SVG, or a ZIP in batch mode.",
        ]}
        limits="Supports Code 128 printable ASCII, the Code 39 character set, EAN-13 and UPC-A. Batch mode accepts up to 25 nonempty lines. Labels retain blank margins for scanning. Verify the result at your intended print size."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <BarcodeGenerator />
    </ToolPage>
  );
}
