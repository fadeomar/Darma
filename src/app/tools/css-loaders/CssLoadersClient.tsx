"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import LoaderCategoryChips from "./components/LoaderCategoryChips";
import LoaderDetailModal from "./components/LoaderDetailModal";
import LoaderEmptyState from "./components/LoaderEmptyState";
import LoaderGallery from "./components/LoaderGallery";
import LoaderStaticGrid from "./components/LoaderStaticGrid";
import LoaderToolbar from "./components/LoaderToolbar";
import { copyTextToClipboard } from "./copy-utils";
import { filterLoaders, hasActiveLoaderFilters, type LoaderFilterState } from "./filter-utils";
import { loadLoaderDetail, loadLoaderPreviewCategories } from "./loader-data";
import { DEFAULT_LOADER_FILTERS, formatLoaderLabel, LOADER_CATEGORIES } from "./loader-utils";
import { LOADER_SOURCE_GROUPS } from "./loader-sources";
import type { LoaderSourceOption } from "./components/LoaderToolbar";
import loaderIndexJson from "./data/generated/loader-index.json";
import sourceStatsJson from "./data/generated/source-stats.json";
import type { LoaderCategory, LoaderDefinition, LoaderGalleryMode, LoaderIndexItem, LoaderPreviewItem } from "./types";

const DEFAULT_LOADERS_PAGE_SIZE = 48;
const LOADERS_PAGE_SIZE_OPTIONS = [24, 48, 72] as const;
const FAVORITES_STORAGE_KEY = "darma-css-loader-favorites";

const loaderIndex = loaderIndexJson as LoaderIndexItem[];
const loaderIds = new Set(loaderIndex.map((loader) => loader.id));

const availableCategories = LOADER_CATEGORIES.filter((category) => {
  if (category === "all" || category === "popular") return true;
  return loaderIndex.some((loader) => loader.category === category);
});

const categoryStats = loaderIndex.reduce<Partial<Record<LoaderCategory, number>>>((stats, loader) => {
  stats[loader.category] = (stats[loader.category] ?? 0) + 1;
  return stats;
}, {});

const sourceStats = sourceStatsJson as { total: number; groups: Record<string, number> };
const sourceGroupCount = Object.keys(sourceStats.groups).length;

// Counted from the index rather than source-stats so the label always matches what
// the filter can actually return. Registry order keeps the list deterministic.
const sourceOptions: LoaderSourceOption[] = LOADER_SOURCE_GROUPS.map((group) => ({
  value: group.id,
  label: group.name,
  count: loaderIndex.filter((loader) => loader.sourceId === group.id).length,
  isOriginal: group.isOriginal,
})).filter((option) => option.count > 0);

function readFavoriteIds() {
  if (typeof window === "undefined") return new Set<string>();

  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(parsed.filter((value): value is string => typeof value === "string" && loaderIds.has(value)));
  } catch {
    return new Set<string>();
  }
}

function getCategoriesRequiredForVisibleLoaders(loaders: LoaderIndexItem[], activeCategory: LoaderCategory) {
  if (activeCategory === "popular") return ["popular"];

  if (activeCategory === "all") {
    // In the "all" view, use the popular chunk for popular loaders so all popular cards
    // get their previews from one request instead of waiting for many per-category chunks.
    // Non-popular visible loaders still load via their individual category chunks.
    const nonPopularCategories = [...new Set(loaders.filter((l) => !l.flags.popular).map((l) => l.category))];
    const hasPopularLoaders = loaders.some((l) => l.flags.popular);
    return hasPopularLoaders ? ["popular", ...nonPopularCategories] : nonPopularCategories;
  }

  return [...new Set(loaders.map((loader) => loader.category))];
}

function CopyToast({ message }: { message: string }) {
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          key={message}
          className="css-loaders-copy-toast"
          role="status"
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.2 }}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          <span>{message}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}


type QuickCollection = {
  id: string;
  title: string;
  description: string;
  filters: Partial<LoaderFilterState>;
  mode?: LoaderGalleryMode;
  pause?: boolean;
};

const QUICK_COLLECTIONS: QuickCollection[] = [
  {
    id: "button-loaders",
    title: "Button states",
    description: "Small loaders for save, submit, upload, and checkout buttons.",
    filters: { category: "button", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "skeletons",
    title: "Skeleton screens",
    description: "Layout-friendly placeholders for cards, dashboards, and content blocks.",
    filters: { category: "skeleton", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "grid",
  },
  {
    id: "react-tailwind",
    title: "React / Tailwind",
    description: "Copy framework-ready loaders with component and utility-class outputs.",
    filters: { category: "all", format: "react", query: "tailwind", savedOnly: false, sort: "popular" },
    mode: "grid",
  },
  {
    id: "subtle-progress",
    title: "Progress UI",
    description: "Bars and lightweight progress indicators for dashboards and uploads.",
    filters: { category: "progress", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "auth-wait",
    title: "Auth & redirect",
    description: "Compact spinners for sign-in, verification, redirects, and route changes.",
    filters: { category: "spinners", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "typing-ai",
    title: "Typing / AI response",
    description: "Dots and pulse patterns for chat, assistants, and generated responses.",
    filters: { category: "dots", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "pulse-status",
    title: "Live status",
    description: "Pulse-based indicators for sync, recording, presence, and live processing.",
    filters: { category: "pulse", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "bars-data",
    title: "Data processing",
    description: "Bar loaders for analytics, imports, exports, transforms, and batch work.",
    filters: { category: "bars", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "dashboard-refresh",
    title: "Dashboard refresh",
    description: "Low-noise loaders that sit beside metrics, charts, and data refresh actions.",
    filters: { category: "minimal", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "compact",
  },
  {
    id: "tailwind-classes",
    title: "Tailwind classes",
    description: "Loaders that ship a utility-class version you can paste straight into markup.",
    filters: { category: "all", format: "tailwind", query: "", savedOnly: false, sort: "popular" },
    mode: "grid",
  },
  {
    id: "full-page",
    title: "Full-page wait",
    description: "Stronger visual loaders for initial app boot and blocking transitions.",
    filters: { category: "popular", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "grid",
  },
  {
    id: "playful",
    title: "Playful products",
    description: "Characterful animations for education, games, creator, and youth products.",
    filters: { category: "fun", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "grid",
  },
  {
    id: "creative-brand",
    title: "Brand moment",
    description: "Expressive loaders for landing pages, campaigns, launches, and showcases.",
    filters: { category: "creative", format: "all", query: "", savedOnly: false, sort: "popular" },
    mode: "grid",
  },
  {
    id: "saved-favorites",
    title: "My saved loaders",
    description: "Jump straight to loaders you previously saved in this browser.",
    filters: { category: "all", format: "all", query: "", savedOnly: true, sort: "popular" },
    mode: "grid",
  },
];

function QuickLoaderCollections({ onApply }: { onApply: (collection: QuickCollection) => void }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? QUICK_COLLECTIONS : QUICK_COLLECTIONS.slice(0, 6);

  return (
    <div>
      <section className="css-loaders-quick-collections" aria-label="Quick loader use cases">
        {visible.map((collection) => (
          <button key={collection.id} type="button" onClick={() => onApply(collection)} className="css-loaders-quick-card">
            <strong>{collection.title}</strong>
            <span>{collection.description}</span>
          </button>
        ))}
      </section>
      <button
        type="button"
        onClick={() => setShowAll((value) => !value)}
        aria-expanded={showAll}
        className="mt-3 text-xs font-bold text-[var(--color-primary-text-strong)] hover:underline"
      >
        {showAll ? "Show fewer use cases" : `Show all ${QUICK_COLLECTIONS.length} use cases`}
      </button>
    </div>
  );
}

/**
 * Category hub routes render the same gallery with their filter already
 * applied, so `/tools/css-loaders/skeletons` opens on skeletons instead of
 * asking the reader to re-pick the category they just clicked.
 */
type FeaturedLoaders = {
  loaders: LoaderPreviewItem[];
  anchorPrefix: string;
  title: string;
  titleId: string;
  showSkeletonLink?: boolean;
};

export default function CssLoadersClient({
  initialFilters,
  featured,
}: {
  initialFilters?: Partial<LoaderFilterState>;
  featured?: FeaturedLoaders;
} = {}) {
  const [filters, setFilters] = useState<LoaderFilterState>({ ...DEFAULT_LOADER_FILTERS, ...initialFilters });
  const deferredFilters = useDeferredValue(filters);
  const [currentPage, setCurrentPage] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [galleryMode, setGalleryMode] = useState<LoaderGalleryMode>("grid");
  const [pageSize, setPageSize] = useState<number>(DEFAULT_LOADERS_PAGE_SIZE);
  const [highlightedLoaderId, setHighlightedLoaderId] = useState<string | null>(null);
  const [selectedLoaderId, setSelectedLoaderId] = useState<string | null>(null);
  const [selectedLoaderSummary, setSelectedLoaderSummary] = useState<LoaderIndexItem | null>(null);
  const [selectedLoader, setSelectedLoader] = useState<LoaderDefinition | null>(null);
  const [detailError, setDetailError] = useState("");
  const [loaderPreviewById, setLoaderPreviewById] = useState<Map<string, LoaderPreviewItem>>(() => new Map());
  const [loadingPreviewCategories, setLoadingPreviewCategories] = useState<Set<string>>(() => new Set());
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [favoritesHydrated, setFavoritesHydrated] = useState(false);
  const [copyToastMessage, setCopyToastMessage] = useState("");
  const loadedPreviewCategoriesRef = useRef(new Set<string>());
  const detailRequestRef = useRef(0);
  const copyToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setFavoriteIds(readFavoriteIds());
    setFavoritesHydrated(true);
  }, []);

  useEffect(() => {
    if (!favoritesHydrated || typeof window === "undefined") return;
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favoriteIds]));
  }, [favoriteIds, favoritesHydrated]);

  useEffect(() => {
    return () => {
      if (copyToastTimerRef.current) window.clearTimeout(copyToastTimerRef.current);
    };
  }, []);

  const baseFilteredLoaders = useMemo(() => filterLoaders(loaderIndex, deferredFilters), [deferredFilters]);
  const filteredLoaders = useMemo(() => {
    if (!deferredFilters.savedOnly) return baseFilteredLoaders;
    return baseFilteredLoaders.filter((loader) => favoriteIds.has(loader.id));
  }, [baseFilteredLoaders, favoriteIds, deferredFilters.savedOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredLoaders.length / pageSize));
  const pageStart = filteredLoaders.length ? (currentPage - 1) * pageSize : 0;
  const pageEnd = Math.min(pageStart + pageSize, filteredLoaders.length);
  const currentPageLoaders = useMemo(() => filteredLoaders.slice(pageStart, pageEnd), [filteredLoaders, pageStart, pageEnd]);
  const visibleCategories = useMemo(
    () => getCategoriesRequiredForVisibleLoaders(currentPageLoaders, deferredFilters.category),
    [currentPageLoaders, deferredFilters.category],
  );

  useEffect(() => {
    setCurrentPage((page) => Math.min(Math.max(page, 1), totalPages));
  }, [totalPages]);

  useEffect(() => {
    const missingCategories = visibleCategories.filter((category) => !loadedPreviewCategoriesRef.current.has(category));
    if (!missingCategories.length) return;

    let cancelled = false;
    let completed = false;
    missingCategories.forEach((category) => loadedPreviewCategoriesRef.current.add(category));
    setLoadingPreviewCategories((current) => new Set([...current, ...missingCategories]));

    loadLoaderPreviewCategories(missingCategories)
      .then((previews) => {
        if (cancelled) return;
        completed = true;
        setLoaderPreviewById((current) => {
          const next = new Map(current);
          previews.forEach((preview) => next.set(preview.id, preview));
          return next;
        });
      })
      .catch((error) => {
        if (cancelled) return;
        missingCategories.forEach((category) => loadedPreviewCategoriesRef.current.delete(category));
        showCopyToast(error instanceof Error ? error.message : "Could not load loader previews");
      })
      .finally(() => {
        if (cancelled) return;
        setLoadingPreviewCategories((current) => {
          const next = new Set(current);
          missingCategories.forEach((category) => next.delete(category));
          return next;
        });
      });

    return () => {
      cancelled = true;
      // Remove from the ref if the load didn't complete so it can be retried on remount
      // (handles React Strict Mode double-invocation in development)
      if (!completed) {
        missingCategories.forEach((category) => loadedPreviewCategoriesRef.current.delete(category));
      }
    };
  }, [visibleCategories]);

  const activeFilters = hasActiveLoaderFilters(filters);
  const isFilteringDeferred = filters !== deferredFilters;
  const isLoadingVisiblePreviews = currentPageLoaders.some((loader) => !loaderPreviewById.has(loader.id)) || loadingPreviewCategories.size > 0;

  function showCopyToast(message: string) {
    setCopyToastMessage(message);
    if (copyToastTimerRef.current) window.clearTimeout(copyToastTimerRef.current);
    copyToastTimerRef.current = window.setTimeout(() => setCopyToastMessage(""), 2200);
  }

  function patchFilters(patch: Partial<LoaderFilterState>) {
    setFilters((current) => ({ ...current, ...patch }));
    setCurrentPage(1);
    setHighlightedLoaderId(null);
  }

  function resetFilters() {
    setFilters({ ...DEFAULT_LOADER_FILTERS, ...initialFilters });
    setCurrentPage(1);
    setHighlightedLoaderId(null);
  }

  function applyQuickCollection(collection: QuickCollection) {
    setFilters((current) => ({ ...current, ...collection.filters }));
    if (collection.mode) setGalleryMode(collection.mode);
    if (typeof collection.pause === "boolean") setIsPaused(collection.pause);
    setCurrentPage(1);
    setHighlightedLoaderId(null);
    showCopyToast(`${collection.title} filters applied`);
  }

  function openLoader(loader: LoaderIndexItem) {
    const requestId = detailRequestRef.current + 1;
    detailRequestRef.current = requestId;
    setSelectedLoaderId(loader.id);
    setSelectedLoaderSummary(loader);
    setSelectedLoader(null);
    setDetailError("");
    setHighlightedLoaderId(loader.id);

    loadLoaderDetail(loader.id)
      .then((definition) => {
        if (detailRequestRef.current !== requestId) return;
        setSelectedLoader(definition);
      })
      .catch((error) => {
        if (detailRequestRef.current !== requestId) return;
        setDetailError(error instanceof Error ? error.message : "Could not load this loader detail file.");
      });
  }

  function closeLoader() {
    detailRequestRef.current += 1;
    setSelectedLoaderId(null);
    setSelectedLoaderSummary(null);
    setSelectedLoader(null);
    setDetailError("");
  }

  function toggleFavorite(loaderId: string) {
    const wasSaved = favoriteIds.has(loaderId);
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (wasSaved) next.delete(loaderId);
      else next.add(loaderId);
      return next;
    });
    showCopyToast(wasSaved ? "Removed from saved loaders" : "Saved loader locally");
  }

  async function copyPreviewSnippet(loader: LoaderPreviewItem, format: "css" | "html") {
    const text = format === "css" ? loader.previewCss.trim() : loader.previewHtml.trim();

    try {
      await copyTextToClipboard(text);
      showCopyToast(`${format.toUpperCase()} copied from ${loader.name}`);
    } catch (error) {
      showCopyToast("Could not copy automatically. Please copy from the code panel.");
      throw error;
    }
  }

  function highlightRandomLoader() {
    if (!filteredLoaders.length) return;

    const randomIndex = Math.floor(Math.random() * filteredLoaders.length);
    const loader = filteredLoaders[randomIndex];
    setCurrentPage(Math.floor(randomIndex / pageSize) + 1);
    openLoader(loader);

    showCopyToast(`Random pick: ${loader.name}`);

    window.requestAnimationFrame(() => {
      document.getElementById(`css-loader-card-${loader.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <div className={cn("css-loaders-shell space-y-6", isPaused && "css-loaders-paused")}> 
      {featured ? (
        <section className="css-loaders-featured" aria-labelledby={featured.titleId}>
          <div className="css-loaders-featured-head">
            <h2 id={featured.titleId}>{featured.title}</h2>
            {featured.showSkeletonLink ? (
              <Link href="/tools/css-loaders/skeletons" className="css-loaders-hub-link">
                Skeleton screens
              </Link>
            ) : null}
          </div>
          <LoaderStaticGrid loaders={featured.loaders} anchorPrefix={featured.anchorPrefix} onOpenLoader={openLoader} />
        </section>
      ) : null}
      <section className="css-loaders-gallery-hero">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="soft">Publish-ready</Badge>
            <Badge variant="outline">{loaderIndex.length} loaders</Badge>
            <Badge variant="outline">{sourceGroupCount} source groups</Badge>
            <Badge variant="outline">{favoriteIds.size} saved</Badge>
          </div>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-[var(--color-text)] sm:text-3xl">
            Browse, customize, and copy CSS loaders without rendering a huge animation wall.
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
            Browse production-ready CSS loaders with fast metadata loading, category preview chunks, copy shortcuts, favorites, and a customization modal that opens full code only when you choose a loader.
          </p>
          <div className="css-loaders-production-strip" aria-label="Production checks">
            <span>Lazy preview chunks</span>
            <span>Pause all animations</span>
            <span>Reduced-motion aware</span>
            <span>Local favorites</span>
          </div>
        </div>

        <div className="css-loaders-hero-stats" aria-label="Gallery stats">
          <div>
            <strong>{loaderIndex.length}</strong>
            <span>Indexed</span>
          </div>
          <div>
            <strong>{currentPageLoaders.length}</strong>
            <span>On page</span>
          </div>
          <div>
            <strong>{loaderPreviewById.size}</strong>
            <span>Previews</span>
          </div>
          <div>
            <strong>{sourceGroupCount}</strong>
            <span>Sources</span>
          </div>
        </div>
      </section>

      <QuickLoaderCollections onApply={applyQuickCollection} />

      <LoaderToolbar
        filters={filters}
        sourceOptions={sourceOptions}
        totalCount={loaderIndex.length}
        resultCount={filteredLoaders.length}
        pageStart={pageStart}
        pageEnd={pageEnd}
        isPaused={isPaused}
        galleryMode={galleryMode}
        pageSize={pageSize}
        pageSizeOptions={LOADERS_PAGE_SIZE_OPTIONS}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
        hasActiveFilters={activeFilters}
        onFiltersChange={patchFilters}
        onModeChange={setGalleryMode}
        onReset={resetFilters}
        onRandom={highlightRandomLoader}
        onTogglePause={() => setIsPaused((current) => !current)}
      />

      <LoaderCategoryChips
        categories={availableCategories as LoaderCategory[]}
        activeCategory={filters.category}
        savedOnly={filters.savedOnly}
        savedCount={favoriteIds.size}
        onChange={(category) => patchFilters({ category, savedOnly: false })}
        onToggleSaved={() => patchFilters({ savedOnly: !filters.savedOnly })}
      />

      <div className="css-loaders-category-summary" aria-label="Available category counts">
        {Object.entries(categoryStats)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([category, count]) => {
            const loaderCategory = category as LoaderCategory;
            const isActive = filters.category === loaderCategory && !filters.savedOnly;

            return (
              <button
                key={category}
                type="button"
                aria-pressed={isActive}
                onClick={() => patchFilters({ category: loaderCategory, savedOnly: false })}
                className={cn("css-loaders-category-summary-chip", isActive && "css-loaders-category-summary-chip-active")}
              >
                {formatLoaderLabel(category)} <strong>{count}</strong>
              </button>
            );
          })}
      </div>

      {isFilteringDeferred ? <div className="css-loaders-filtering-status">Updating gallery results…</div> : null}

      {filteredLoaders.length ? (
        <LoaderGallery
          loaders={filteredLoaders}
          currentPageLoaders={currentPageLoaders}
          loaderPreviewById={loaderPreviewById}
          currentPage={currentPage}
          totalPages={totalPages}
          pageStart={pageStart}
          pageEnd={pageEnd}
          galleryMode={galleryMode}
          highlightedLoaderId={highlightedLoaderId}
          favoriteIds={favoriteIds}
          isLoadingVisiblePreviews={isLoadingVisiblePreviews}
          onPageChange={setCurrentPage}
          onOpenLoader={openLoader}
          onToggleFavorite={toggleFavorite}
          onCopyPreview={copyPreviewSnippet}
          onCopySuccess={showCopyToast}
        />
      ) : (
        <LoaderEmptyState onReset={resetFilters} />
      )}

      <LoaderDetailModal
        loader={selectedLoader}
        loaderSummary={selectedLoaderSummary}
        loading={Boolean(selectedLoaderId && !selectedLoader && !detailError)}
        error={detailError}
        open={Boolean(selectedLoaderId)}
        onClose={closeLoader}
        onCopySuccess={showCopyToast}
      />
      <CopyToast message={copyToastMessage} />
    </div>
  );
}
