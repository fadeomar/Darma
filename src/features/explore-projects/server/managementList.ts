import type { Element } from "@/features/elements/domain/element";
import { detectTechnologies } from "../domain/technologies";
import { DIFFICULTIES, type CatalogEntrySource, type CatalogEntryStatus, type ManagementEntry, type ProjectMetadata } from "../domain/types";

export const MANAGEMENT_SORTS = ["updated", "oldest", "title"] as const;
export type ManagementSort = (typeof MANAGEMENT_SORTS)[number];

export type ManagementQuery = {
  q: string;
  status: CatalogEntryStatus | "";
  source: CatalogEntrySource | "";
  category: string;
  technology: string;
  difficulty: string;
  sort: ManagementSort;
  page: number;
  pageSize: number;
};

export type ManagementPage = {
  items: ManagementEntry[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<CatalogEntryStatus, number>;
  technologies: string[];
};

const STATUSES: readonly CatalogEntryStatus[] = ["draft", "published", "archived", "pending"];

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | "" {
  return allowed.includes(value as T) ? (value as T) : "";
}

export function parseManagementQuery(params: URLSearchParams): ManagementQuery {
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    q: (params.get("q") ?? "").trim().slice(0, 200),
    status: pick(params.get("status"), STATUSES),
    source: pick(params.get("source"), ["managed", "bundled"] as const),
    category: (params.get("category") ?? "").slice(0, 50),
    technology: (params.get("technology") ?? "").slice(0, 50),
    difficulty: pick(params.get("difficulty"), DIFFICULTIES),
    sort: pick(params.get("sort"), MANAGEMENT_SORTS) || "updated",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: 20,
  };
}

export function bundledToEntry(element: Element): ManagementEntry {
  const status: CatalogEntryStatus = element.deleted ? "archived" : element.reviewed ? "published" : "pending";
  return {
    id: element.id,
    source: "bundled",
    slug: element.slug ?? null,
    title: element.title,
    shortDescription: element.shortDescription ?? "",
    status,
    mainCategory: element.mainCategory,
    tags: element.tags,
    technologies: detectTechnologies(element),
    difficulty: null,
    hasUnpublishedChanges: false,
    publicPath:
      status !== "published" ? null : element.slug ? `/elements/${element.slug}` : `/element/${element.id}`,
    updatedAt: element.updatedAt.toISOString(),
    version: null,
  };
}

export function managedToEntry(project: {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published" | "archived";
  metadata: ProjectMetadata;
  hasUnpublishedChanges: boolean;
  updatedAt: Date;
  version: number;
}): ManagementEntry {
  return {
    id: project.id,
    source: "managed",
    slug: project.slug,
    title: project.title,
    shortDescription: project.metadata.shortDescription,
    status: project.status,
    mainCategory: project.metadata.mainCategory,
    tags: project.metadata.tags,
    technologies: project.metadata.technologies,
    difficulty: project.metadata.difficulty,
    hasUnpublishedChanges: project.status === "published" && project.hasUnpublishedChanges,
    publicPath: project.status === "published" ? `/elements/${project.slug}` : null,
    updatedAt: project.updatedAt.toISOString(),
    version: project.version,
  };
}

export function queryEntries(entries: readonly ManagementEntry[], query: ManagementQuery): ManagementPage {
  const counts: Record<CatalogEntryStatus, number> = { draft: 0, published: 0, archived: 0, pending: 0 };
  for (const entry of entries) counts[entry.status] += 1;

  const needle = query.q.toLocaleLowerCase();
  const matches = entries.filter(
    (entry) =>
      (!query.status || entry.status === query.status) &&
      (!query.source || entry.source === query.source) &&
      (!query.category || entry.mainCategory.includes(query.category)) &&
      (!query.technology || entry.technologies.includes(query.technology)) &&
      (!query.difficulty || entry.difficulty === query.difficulty) &&
      (!needle ||
        [entry.title, entry.shortDescription, entry.slug ?? "", ...entry.tags].some((text) =>
          text.toLocaleLowerCase().includes(needle),
        )),
  );

  matches.sort((a, b) => {
    if (query.sort === "title") return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    const byDate = a.updatedAt.localeCompare(b.updatedAt);
    return (query.sort === "oldest" ? byDate : -byDate) || a.id.localeCompare(b.id);
  });

  const lastPage = Math.max(1, Math.ceil(matches.length / query.pageSize));
  const page = Math.min(query.page, lastPage);
  const start = (page - 1) * query.pageSize;
  return {
    items: matches.slice(start, start + query.pageSize),
    total: matches.length,
    page,
    pageSize: query.pageSize,
    counts,
    technologies: [...new Set(entries.flatMap((entry) => entry.technologies))].sort((a, b) => a.localeCompare(b)),
  };
}
