import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import SubtitleConverter from "./SubtitleConverter";

const toolId = "subtitle-converter";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function SubtitleConverterPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Convert an SRT caption file to WebVTT for a video on your website.",
          "Shift dialogue back into sync after trimming an intro or adding a new title card.",
          "Correct gradual subtitle drift by changing the timing scale.",
        ]}
        steps={[
          "Open a UTF-8 SRT or VTT file, or paste the subtitles.",
          "Choose the output format. Set an offset in seconds or a timing scale if needed.",
          "Check the converted preview and download or copy the result.",
        ]}
        limits="Works with up to 5,000 cues and 500,000 characters. It keeps wording, overlap, and bold, italic and underline tags. Other styling tags are removed, and WebVTT speaker tags become a name before the text in SRT. WebVTT styles, regions, notes and header metadata are omitted. SRT also omits WebVTT cue settings and IDs."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <SubtitleConverter />
    </ToolPage>
  );
}
