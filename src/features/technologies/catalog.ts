import { z } from "zod";
import { AI_DELIVERY_QUALITY } from "./content/ai-delivery-quality";
import { APIS_FORMATS } from "./content/apis-formats";
import { DATA } from "./content/data";
import { FRONTEND_BACKEND } from "./content/frontend-backend";
import { LANGUAGES } from "./content/languages";
import { technologySchema, type Technology, type TechnologyCategory } from "./schema";

export const TECHNOLOGIES: Technology[] = z
  .array(technologySchema)
  .parse([...LANGUAGES, ...FRONTEND_BACKEND, ...DATA, ...APIS_FORMATS, ...AI_DELIVERY_QUALITY]);

export const TECHNOLOGY_CATEGORIES: Array<{ id: TechnologyCategory; label: string; text: string }> = [
  { id: "languages", label: "Languages", text: "What you write programs in" },
  { id: "frontend", label: "Frontend", text: "What people see and use in the browser" },
  { id: "backend", label: "Backend", text: "What runs on the server" },
  { id: "data", label: "Data and storage", text: "Where information is kept and queried" },
  { id: "apis-formats", label: "APIs and formats", text: "How systems exchange information" },
  { id: "ai", label: "AI engineering", text: "Patterns and protocols for building with language models" },
  { id: "delivery", label: "Delivery and infrastructure", text: "How code is versioned, packaged and run" },
  { id: "quality", label: "Testing and quality", text: "How you find out that it works" },
];

const BY_SLUG = new Map(TECHNOLOGIES.map((item) => [item.slug, item]));

export const getTechnologies = () => TECHNOLOGIES;
export const getTechnology = (slug: string) => BY_SLUG.get(slug);
export const getTechnologiesBySlugs = (slugs: readonly string[]) =>
  slugs.map((slug) => BY_SLUG.get(slug)).filter((item): item is Technology => Boolean(item));
export const getTechnologyCategoryLabel = (id: TechnologyCategory) =>
  TECHNOLOGY_CATEGORIES.find((item) => item.id === id)?.label ?? id;

type RelatedKey = "paths" | "careers" | "terms" | "editorial";

/** Reverse lookup, so careers, paths, terms and guides link back without storing the relationship twice. */
export const getTechnologiesRelatedTo = (key: RelatedKey, slug: string) =>
  TECHNOLOGIES.filter((item) => item.related[key].includes(slug));

/** The only fields that cross to client components. Full entries stay on the server. */
export type TechnologyCardData = Pick<Technology, "slug" | "name" | "category" | "kind" | "summary" | "featured">;
export const toTechnologyCard = ({ slug, name, category, kind, summary, featured }: Technology): TechnologyCardData => ({ slug, name, category, kind, summary, featured });
