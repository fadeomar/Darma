// src/app/_helpers/elementPage.ts
import type { Metadata } from "next";
import { PROJECT_SEARCH_COPY } from "@/features/elements/seo/projectSearchCopy";
import type { ManagedElementInfo } from "@/features/elements/domain/element";
import { encodeAssetPath } from "@/features/explore-projects/domain/assets";
import { absoluteUrl, DEFAULT_OG_IMAGE } from "@/features/tools/seo";

type ElementLike = {
  id?: string | null;
  slug?: string | null;
  title?: string | null;
  shortDescription?: string | null;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
  tags?: string[];
  html?: string | null;
  css?: string | null;
  js?: string | null;
  managed?: ManagedElementInfo;
};

function getThumbnailUrl(el: ElementLike): string | null {
  if (!el.managed?.thumbnail) return null;
  return absoluteUrl(`${el.managed.contentBasePath}${encodeAssetPath(el.managed.thumbnail)}`);
}

const searchCopy = (el: ElementLike) => PROJECT_SEARCH_COPY[el.slug?.trim() ?? ""] ?? PROJECT_SEARCH_COPY[el.id ?? ""] ?? {};

export function getElementSeoDescription(el: ElementLike) {
  return (
    searchCopy(el).description || el.shortDescription?.trim() || el.description?.trim() || "HTML/CSS/JS element from Darma."
  );
}

/**
 * Canonical rule:
 * - Prefer slug route as canonical if slug exists: /elements/[slug]
 * - Otherwise fall back to id route: /element/[id]
 */
export function getElementCanonicalPath(el: ElementLike) {
  const slug = el.slug?.trim();
  if (slug) return `/elements/${slug}`;
  if (el.id) return `/element/${el.id}`;
  return "/elements";
}

export function buildElementMetadata(el: ElementLike): Metadata {
  const name = searchCopy(el).title ?? el.title;
  const title = name ? `${name} | Darma` : "Element | Darma";
  const description = getElementSeoDescription(el);
  const canonical = getElementCanonicalPath(el);
  const image = getThumbnailUrl(el);

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: canonical,
      images: [image ? { url: image, alt: el.title ?? "" } : DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

const LANGUAGES = [["html", "HTML"], ["css", "CSS"], ["js", "JavaScript"]] as const;

/**
 * Structured data for a project. Every value is stored with it and shown on the page.
 * Bundled records name no author or licence, so neither is claimed for them.
 */
export function buildElementJsonLd(el: ElementLike): string {
  const attribution = el.managed?.attribution;
  const technologies = el.managed?.technologies.length
    ? el.managed.technologies
    : LANGUAGES.filter(([field]) => el[field]?.trim()).map(([, language]) => language);
  const image = getThumbnailUrl(el);
  const data = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: el.title,
    description: getElementSeoDescription(el),
    url: absoluteUrl(getElementCanonicalPath(el)),
    datePublished: el.createdAt,
    dateModified: el.updatedAt,
    ...(technologies.length ? { programmingLanguage: technologies } : {}),
    ...(el.tags?.length ? { keywords: el.tags.join(", ") } : {}),
    ...(attribution?.author ? { author: { "@type": "Person", name: attribution.author } } : {}),
    ...(attribution?.sourceUrl ? { isBasedOn: attribution.sourceUrl } : {}),
    ...(attribution?.license && attribution.license !== "unknown" ? { license: attribution.license } : {}),
    ...(image ? { image } : {}),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildNotFoundMetadata(): Metadata {
  return {
    title: "Element not found | Darma",
    description: "The element you are looking for does not exist.",
    robots: {
      index: false,
      follow: false,
    },
  };
}
