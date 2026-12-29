import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import UnicodeInspector from "./UnicodeInspector";

const toolId = "unicode-inspector";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function UnicodeInspectorPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Find out why two words that look the same do not match.",
          "Check a link or name for letters from another alphabet.",
          "Remove zero width characters from copied text.",
        ]}
        steps={[
          "Paste the text.",
          "Read the list of things to check, then look at the marked characters.",
          "Remove hidden characters if you do not need them, and copy the text.",
        ]}
        limits="Works with up to 5,000 characters. A marked character is not always a problem, and the lookalike check covers common Cyrillic and Greek letters only, so it cannot prove that a link is safe. Joiners that Persian, Urdu and Indic words need are left alone. Names come from Unicode 17 and are downloaded once, but your text is never sent."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <UnicodeInspector />
    </ToolPage>
  );
}
