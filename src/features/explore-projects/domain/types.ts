export type ExploreProjectStatus = "draft" | "published" | "archived";

export const DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** "classic" runs as an ordinary script, "module" supports import statements. */
export type ScriptType = "classic" | "module";

export type ProjectSource = {
  html: string;
  css: string;
  js: string;
  scriptType: ScriptType;
};

export type ProjectOrigin = "original" | "third-party";

export type ProjectAttribution = {
  origin: ProjectOrigin;
  sourceUrl: string;
  author: string;
  /** SPDX id, free text, or "unknown". */
  license: string;
  /** Copyright notice or credit line that must stay with the project. */
  notice: string;
  rightsConfirmed: boolean;
};

export type ProjectMetadata = {
  shortDescription: string;
  description: string;
  mainCategory: string[];
  secondaryCategory: string[];
  tags: string[];
  technologies: string[];
  difficulty: Difficulty | null;
  /** Path of an uploaded image asset. */
  thumbnail: string | null;
  attribution: ProjectAttribution;
};

export type ProjectAsset = {
  path: string;
  mimeType: string;
  size: number;
  sha256: string;
};

export type ProjectRevisionSummary = {
  id: string;
  number: number;
  title: string;
  createdAt: string;
  isLive: boolean;
};

/** Full working copy. Admin-only: never send this to a public route. */
export type ManagedProjectDetail = {
  id: string;
  slug: string;
  title: string;
  status: ExploreProjectStatus;
  metadata: ProjectMetadata;
  source: ProjectSource;
  assets: ProjectAsset[];
  version: number;
  hasUnpublishedChanges: boolean;
  /** Fixed after the first publish so public URLs stay stable. */
  slugLocked: boolean;
  publicPath: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  revisions: ProjectRevisionSummary[];
  /** Short-lived, project-scoped base URL for the working copy's files. */
  draftAssetBasePath: string;
};

export type CatalogEntrySource = "managed" | "bundled";
export type CatalogEntryStatus = ExploreProjectStatus | "pending";

/** One row of the admin list. Covers bundled and managed projects alike. */
export type ManagementEntry = {
  id: string;
  source: CatalogEntrySource;
  slug: string | null;
  title: string;
  shortDescription: string;
  status: CatalogEntryStatus;
  mainCategory: string[];
  tags: string[];
  technologies: string[];
  difficulty: Difficulty | null;
  hasUnpublishedChanges: boolean;
  publicPath: string | null;
  updatedAt: string;
  version: number | null;
};

export const EMPTY_ATTRIBUTION: ProjectAttribution = {
  origin: "original",
  sourceUrl: "",
  author: "",
  license: "",
  notice: "",
  rightsConfirmed: false,
};

export const EMPTY_METADATA: ProjectMetadata = {
  shortDescription: "",
  description: "",
  mainCategory: [],
  secondaryCategory: [],
  tags: [],
  technologies: [],
  difficulty: null,
  thumbnail: null,
  attribution: EMPTY_ATTRIBUTION,
};

export const EMPTY_SOURCE: ProjectSource = { html: "", css: "", js: "", scriptType: "classic" };
