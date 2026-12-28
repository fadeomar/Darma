import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import ImageMetadataRemover from "./ImageMetadataRemover";

const toolId = "image-metadata-remover";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function ImageMetadataRemoverPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Check a camera photo for GPS coordinates before sharing it.",
          "Remove export comments and text fields before uploading an image.",
          "Clean a batch of files and download the results together.",
        ]}
        steps={[
          "Choose JPEG, PNG, WebP or GIF files and review the detected metadata.",
          "Keep ICC profiles for color consistency, or turn that option off for JPEG, PNG and WebP.",
          "Remove metadata, review the list of fields removed, then save the files individually or as a ZIP.",
        ]}
        limits="Supports up to 10 files, 20 MB each and 50 MB combined. Removes recognized metadata containers, without re-encoding image pixels or animation frames. JPEGs that hold more than one picture, such as some phone portrait and HDR photos, are not supported and stay unchanged. Non-default orientation tags are kept where present. ICC profiles and some application-specific data may remain. Review the picture itself for visible personal details."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <ImageMetadataRemover />
    </ToolPage>
  );
}
