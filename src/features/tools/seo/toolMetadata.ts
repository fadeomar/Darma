import type { Metadata } from "next";
import type { ToolDefinition } from "@/features/tools/domain/tool";
import { isPublicReadyTool } from "../domain/publication";
import { absoluteUrl } from "./site";
import { toolSearchCopy } from "./toolSearchCopy";

export function getToolKeywords(tool: ToolDefinition) {
  return Array.from(
    new Set([
      ...(tool.keywords ?? []),
      ...tool.tags,
      ...tool.secondaryCategory,
      ...(tool.audiences ?? []),
      tool.title,
    ]),
  );
}

export function getToolSocialImage(tool: ToolDefinition) {
  if (tool.id === "mini-paint") {
    return {
      url: absoluteUrl("/minipaint/images/preview.jpg"),
      width: 1076,
      height: 722,
      alt: "miniPaint image editor with drawing tools, a canvas, and the layers panel",
    };
  }
  return {
    url: absoluteUrl(tool.id === "css-loaders" ? "/tools/css-loaders/opengraph-image" : `/tool-social/${tool.id}`),
    width: 1200,
    height: 630,
    alt: `${tool.title} – Darma browser tools`,
  };
}

export function buildToolMetadata(tool: ToolDefinition, overrides: Metadata = {}): Metadata {
  const copy = toolSearchCopy[tool.id];
  const title = `${copy?.title ?? tool.title} | Darma Tools`;
  const description = overrides.description ?? copy?.description ?? tool.description;
  const url = absoluteUrl(tool.href);
  const keywords = getToolKeywords(tool);
  const image = getToolSocialImage(tool);
  const socialTitle = typeof overrides.title === "string" ? overrides.title : title;

  return {
    title, description, keywords,
    ...overrides,
    alternates: { ...overrides.alternates, canonical: url },
    openGraph: {
      title: socialTitle,
      description,
      type: "website",
      images: [image],
      ...overrides.openGraph,
      url,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
      ...overrides.twitter,
    },
    ...(!isPublicReadyTool(tool) ? { robots: { index: false, follow: true, googleBot: { index: false, follow: true } } } : {}),
  };
}

/** Shows search engines where a tool sits on the site. It matches the "Tools" link at the top of the page. */
export function buildToolBreadcrumbJsonLd(tool: Pick<ToolDefinition, "title" | "href">) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Tools", path: "/tools" }, { name: tool.title, path: tool.href }].map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}

function applicationCategory(tool: ToolDefinition) {
  const categories = tool.secondaryCategory;
  if (categories.includes("media") || categories.includes("design") || categories.includes("visual")) return "MultimediaApplication";
  if (categories.includes("devtools") || categories.includes("css") || categories.includes("security")) return "DeveloperApplication";
  if (categories.includes("health")) return "HealthApplication";
  if (categories.includes("education")) return "EducationalApplication";
  if (categories.includes("productivity")) return "ProductivityApplication";
  if (tool.layoutType === "interactive-challenge") return "EntertainmentApplication";
  return "UtilitiesApplication";
}

export function buildToolJsonLd(tool: ToolDefinition) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.title,
    description: toolSearchCopy[tool.id]?.description ?? tool.description,
    url: absoluteUrl(tool.href),
    applicationCategory: applicationCategory(tool),
    operatingSystem: "Any",
    browserRequirements: "Requires a modern browser with JavaScript enabled.",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    ...(isPublicReadyTool(tool) ? { image: getToolSocialImage(tool).url } : {}),
    publisher: { "@id": `${absoluteUrl("/")}#organization` },
    keywords: getToolKeywords(tool).join(", "),
    audience: (tool.audiences ?? []).map((audience) => ({
      "@type": "Audience",
      audienceType: audience,
    })),
  };
}
