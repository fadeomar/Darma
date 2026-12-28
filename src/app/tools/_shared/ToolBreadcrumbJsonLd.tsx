import type { ToolDefinition } from "@/features/tools/domain/tool";
import { buildToolJsonLd } from "@/features/tools/seo";
import { absoluteUrl } from "@/features/tools/seo/site";

export function ToolBreadcrumbJsonLd({ tool }: { tool: ToolDefinition }) {
  const structured = [
    buildToolJsonLd(tool),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [ { name: "Tools", path: "/tools" }, { name: tool.title, path: tool.href } ]
        .map(({ name, path }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name,
          item: absoluteUrl(path),
        })),
    },
  ];
  return structured.map((entry) => (
    <script key={entry["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(entry).replace(/</g, "\\u003c"),
    }} />
  ));
}
