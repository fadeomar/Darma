import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import MorseCodeTranslator from "./MorseCodeTranslator";

const toolId = "morse-code-translator";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function MorseCodeTranslatorPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Learn how letters sound in Morse code.",
          "Read a message written in dots and dashes.",
          "Make a puzzle or a lesson activity.",
        ]}
        steps={[
          "Choose a direction.",
          "Enter text, or Morse code with a space between letters and a / between words.",
          "Copy the result, or choose Play sound to hear it.",
        ]}
        limits="Uses International Morse code for English letters, numbers and common punctuation, up to 2,000 characters. Accents are dropped, so é is sent as e. Characters without a code are listed so that you know what was left out. Sound plays for up to two minutes."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <MorseCodeTranslator />
    </ToolPage>
  );
}
