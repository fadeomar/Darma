import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import NatoPhoneticAlphabet from "./NatoPhoneticAlphabet";

const toolId = "nato-phonetic-alphabet";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function NatoPhoneticAlphabetPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Spell your name or address during a call.",
          "Read out a booking reference without mistakes.",
          "Practise the alphabet with the full chart.",
        ]}
        steps={[
          "Enter the text you need to spell.",
          "Turn on capitals if the difference matters.",
          "Read the words aloud in order, or copy them.",
        ]}
        limits="Works with up to 200 characters. Alfa and Juliett are the official spellings. Numbers use their everyday names, and symbols have no official code word, so their usual names are shown. The alphabet covers English letters. Your text stays on this device."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <NatoPhoneticAlphabet />
    </ToolPage>
  );
}
