import type { Element } from "@/features/elements/domain/element";
import type { ElementRepository, ElementSearchResult } from "@/features/elements/domain/element.repository";
import type { ElementSearchSpec } from "@/features/elements/domain/search/elementSearch.types";
import { ElementJsonRepository } from "@/features/elements/infra/json/elementJson.repository";

export type CatalogSources = {
  /** The configured bundled source (JSON or the legacy table). */
  bundled: ElementRepository;
  loadBundledPublic: () => Promise<readonly Element[]>;
  /** Live managed projects without code. Must not throw. */
  loadManaged: () => Promise<readonly Element[]>;
  /** One live managed project with code. Throws if storage is unreachable. */
  findManaged: (match: (element: Element) => boolean) => Promise<Element | null>;
};

/**
 * The single public Explore catalog: bundled and admin-managed projects
 * together. Lists, detail pages, search, categories and the sitemap all read
 * through here, so a project cannot appear in one place and be missing from
 * another.
 *
 * A bundled project always wins a shared id or slug, which keeps existing
 * public URLs pointing where they always have.
 *
 * Managed entries in list results carry no code; cards load `contentBasePath`.
 */
export class CatalogElementRepository implements ElementRepository {
  private readonly merged: ElementJsonRepository;

  constructor(private readonly sources: CatalogSources) {
    this.merged = new ElementJsonRepository(() => this.listPublic());
  }

  async listPublic(): Promise<Element[]> {
    const [bundledAll, managed] = await Promise.all([this.sources.loadBundledPublic(), this.sources.loadManaged()]);
    const bundled = bundledAll.filter((element) => element.reviewed && !element.deleted);
    const ids = new Set(bundled.map((element) => element.id));
    const slugs = new Set(bundled.map((element) => element.slug).filter(Boolean));
    return [...bundled, ...managed.filter((element) => !ids.has(element.id) && !slugs.has(element.slug))];
  }

  search(spec: ElementSearchSpec): Promise<ElementSearchResult> {
    return this.merged.search(spec);
  }

  async getById(id: string): Promise<Element | null> {
    return (await this.sources.bundled.getById(id)) ?? this.sources.findManaged((element) => element.id === id);
  }

  async getBySlug(slug: string): Promise<Element | null> {
    return (await this.sources.bundled.getBySlug(slug)) ?? this.sources.findManaged((element) => element.slug === slug);
  }

  getPublicSecondaryCategories(mainCategory: string): Promise<string[]> {
    return this.merged.getPublicSecondaryCategories(mainCategory);
  }
}
