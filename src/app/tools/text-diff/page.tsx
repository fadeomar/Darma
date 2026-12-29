import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import TextDiff from "./TextDiff";

const toolId = "text-diff";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function TextDiffPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "See what someone changed in a paragraph or list.",
          "Compare two copies of a settings file.",
          "Check that a translation or edit kept every line.",
        ]}
        steps={[
          "Paste the original text and the changed text.",
          "Choose Compare texts. Removed lines start with - and added lines start with +. Changed words are underlined.",
          "Copy or download the differences.",
        ]}
        limits="Works with up to 5,000 lines and 200,000 characters in each text. Capital letters and spaces count as differences. A line that moved is shown as removed in one place and added in another. The download is a plain list of changes, not a patch file. Your text stays on this device."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <TextDiff />
    </ToolPage>
  );
}
