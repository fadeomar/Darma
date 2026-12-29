import type { ToolDefinition } from "@/features/tools/domain/tool";
import { buildToolJsonLd } from "@/features/tools/seo";

/** Describes the tool to search engines. ToolPage already adds the breadcrumb to every tool. */
export function ToolBreadcrumbJsonLd({ tool }: { tool: ToolDefinition }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)).replace(/</g, "\\u003c") }} />;
}
