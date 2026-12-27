import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import PdfPageOrganizer from "./PdfPageOrganizer";
import { PdfStudioGuide } from "./PdfStudioGuide";
import { PDF_TASKS } from "./pdfTasks";

const toolId = "pdf-page-organizer";

export function generateMetadata(): Metadata {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function PdfPageOrganizerPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();
  const jsonLd = { ...buildToolJsonLd(tool), featureList: PDF_TASKS.map((task) => task.title) };

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      headerSize="minimal"
      description="Merge, organise and sign PDFs in your browser. Add text, images or drawings, then download the result."
      article={<PdfStudioGuide />}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PdfPageOrganizer />
    </ToolPage>
  );
}
