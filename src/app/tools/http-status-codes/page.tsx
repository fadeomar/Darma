import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import HttpStatusCodes from "./HttpStatusCodes";

const toolId = "http-status-codes";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function HttpStatusCodesPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Find out what an error from a website or API means.",
          "Choose the right code when you build an API.",
          "Learn the difference between similar codes, such as 401 and 403.",
        ]}
        steps={[
          "Search for a code, such as 502, or for words, such as timeout.",
          "Choose a group to narrow the list. You can also type 4xx.",
          "Read what it means and what to do, or open the standard.",
        ]}
        limits="Covers the codes in the official IANA list, apart from temporary entries. Some services and proxies use their own codes, such as 499 or 520, which are not included. The advice is general, so check the documentation of the service you use."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <HttpStatusCodes />
    </ToolPage>
  );
}
