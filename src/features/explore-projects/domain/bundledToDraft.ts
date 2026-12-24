import categoriesData from "@/data/category.json";
import type { Element } from "@/features/elements/domain/element";
import type { ProjectCreateInput } from "./schemas";
import { detectTechnologies } from "./technologies";
import { EMPTY_ATTRIBUTION } from "./types";

const KNOWN_CATEGORIES = new Set(categoriesData.categories.map((category) => category.name));

/** The bundled preview adds these rules itself, so a copy needs them written out to look the same. */
const BUNDLED_BASE_CSS = `/* Layout that bundled Explore projects receive automatically */
html, body { width: 100%; height: 100%; margin: 0; padding: 0; }
body { display: flex; justify-content: center; align-items: center; min-height: 50dvh; position: relative; }
`;

const labels = (values: readonly string[]) =>
  [...new Set(values.map((value) => value.trim()).filter((value) => value && value.length <= 50))].slice(0, 20);

/** Turns a bundled project into draft input. The bundled original is not touched. */
export function bundledToDraft(element: Element): ProjectCreateInput {
  const text = `${element.description ?? ""}\n${element.html}`;
  const sourceUrl = text.match(/(?:adapted from|source|original)[\s\S]{0,80}?(https?:\/\/[^\s"'<>]+)/i)?.[1] ?? "";
  // A credit anywhere in the text means somebody else's licence may apply.
  const isThirdParty = Boolean(sourceUrl) || /\b(?:licen[cs]ed?|copyright|codepen\.io)\b/i.test(text);

  return {
    title: `${element.title} (copy)`.slice(0, 200),
    slug: "",
    metadata: {
      shortDescription: (element.shortDescription ?? "").trim().slice(0, 300),
      description: (element.description ?? "").slice(0, 50_000),
      mainCategory: element.mainCategory.filter((name) => KNOWN_CATEGORIES.has(name)).slice(0, 5),
      secondaryCategory: labels(element.secondaryCategory),
      tags: labels(element.tags),
      technologies: detectTechnologies(element),
      difficulty: null,
      thumbnail: null,
      attribution: {
        ...EMPTY_ATTRIBUTION,
        origin: isThirdParty ? "third-party" : "original",
        sourceUrl: sourceUrl.length <= 500 ? sourceUrl : "",
        license: isThirdParty ? "unknown" : "",
      },
    },
    source: {
      html: element.html,
      css: `${BUNDLED_BASE_CSS}\n${element.css}`,
      js: element.js ?? "",
      scriptType: "classic",
    },
  };
}
