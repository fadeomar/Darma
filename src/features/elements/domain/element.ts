// src/features/projects/domain/element.ts

export type ElementId = string;

/** Present only on projects created in the Explore Project Manager. */
export type ManagedElementInfo = {
  /** Public path of the live version's files, ending in "/". */
  contentBasePath: string;
  scriptType: "classic" | "module";
  technologies: string[];
  difficulty: string | null;
  thumbnail: string | null;
  attribution: { sourceUrl: string; author: string; license: string; notice: string } | null;
};

export type Element = {
  id: ElementId;

  title: string;
  description: string | null;
  shortDescription: string | null;

  html: string;
  css: string;
  js: string | null;

  tags: string[];
  mainCategory: string[];
  secondaryCategory: string[];

  deleted: boolean;
  reviewed: boolean;

  createdAt: Date;
  updatedAt: Date;
  slug?: string | null;

  managed?: ManagedElementInfo;
};
