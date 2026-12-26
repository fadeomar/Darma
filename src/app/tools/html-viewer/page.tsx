import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolJsonLd, buildToolMetadata } from "@/features/tools/seo";
import HtmlViewer from "./HtmlViewer";
import { HtmlViewerGuide } from "./HtmlViewerGuide";

const toolId = "html-viewer";
const FEATURES = [
  "Live HTML preview",
  "HTML editor with syntax highlighting and line numbers",
  "Open .html and .htm files",
  "Format, copy and download HTML",
  "Optional JavaScript",
  "Works on desktop and mobile",
];

export function generateMetadata(): Metadata {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool, { title: "Free Online HTML Viewer & Editor with Live Preview | Darma" }) : {};
}

export default function HtmlViewerPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();
  const jsonLd = { ...buildToolJsonLd(tool), featureList: FEATURES };

  return (
    <ToolPage
      tool={tool}
      maxWidth="wide"
      headerSize="minimal"
      description="Paste, edit or upload HTML code and instantly preview how it looks in a browser."
      article={<HtmlViewerGuide />}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HtmlViewer />
    </ToolPage>
  );
}
