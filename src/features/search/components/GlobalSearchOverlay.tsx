"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Clock3, Code2, Command, Gamepad2, Layers3, ListChecks, Loader2, Search, Sparkles, Wrench, X } from "lucide-react";
import { Badge, Button, InlineError } from "@/components/ui";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  CoreEmptyState,
  CoreSearchInput,
  hasLegacyCoreActivity,
  migrateLegacyCoreActivity,
  recordCoreActivity,
  toCoreActivityRef,
  useCoreActivity,
  type CoreEntity,
  type CoreEntityKind,
} from "@/core";
import { cn } from "@/lib/cn";
import { guardedNavigation } from "@/lib/navigationGuard";
import { loadSearchIndex, loadSearchRouteRefs } from "../lib/searchIndexClient";
import { searchUnifiedEntities } from "../lib/unifiedSearchQuery";
import "../styles/global-search.css";

type GlobalSearchContextValue = {
  open: () => void;
  close: () => void;
  toggle: () => void;
  isOpen: boolean;
};

type SearchIndexState = {
  status: "idle" | "loading" | "ready" | "error";
  entities: readonly CoreEntity[];
};

const EMPTY_INDEX: SearchIndexState = { status: "idle", entities: [] };

const GlobalSearchContext = createContext<GlobalSearchContextValue | null>(null);
/* Recent *queries* stay search-specific; visited entities live in Core activity. */
const RECENT_QUERIES_KEY = "darma:global-search:recent-queries";

const KIND_LABELS: Record<CoreEntityKind, string> = {
  tool: "Tool",
  game: "Game",
  project: "Project",
  workflow: "Workflow",
  collection: "Collection",
  template: "Template",
  component: "Component",
  resource: "Resource",
  ai: "AI",
  learning: "Learning",
};

const KIND_ICONS: Record<CoreEntityKind, typeof Search> = {
  tool: Wrench,
  game: Gamepad2,
  project: Code2,
  workflow: ListChecks,
  collection: Layers3,
  template: Sparkles,
  component: Layers3,
  resource: Layers3,
  ai: Sparkles,
  learning: Sparkles,
};

const FEATURED_QUERIES = ["react", "career", "agile", "accessibility", "image", "calculator"];

function readJsonArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];

  try {
    const value = window.localStorage.getItem(key);
    if (!value) return [];
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, value: readonly T[]) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors. Search should remain fully usable without persistence.
  }
}

function getEntitySubtitle(entity: CoreEntity) {
  return [entity.categories?.[0], entity.tags?.[0]].filter(Boolean).join(" • ") || KIND_LABELS[entity.kind] || entity.kind;
}

function getShortcutLabel() {
  if (typeof navigator === "undefined") return "Ctrl K";
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform) ? "⌘ K" : "Ctrl K";
}

function GlobalSearchResult({ entity, active, onSelect }: { entity: CoreEntity; active: boolean; onSelect: (entity: CoreEntity) => void }) {
  const Icon = KIND_ICONS[entity.kind] ?? Search;

  return (
    <button
      type="button"
      onClick={() => onSelect(entity)}
      className={cn(
        "global-search-result group flex w-full items-center gap-3 rounded-[var(--radius-lg)] border p-3 text-left transition focus-visible:shadow-[var(--focus-ring)] motion-reduce:transition-none",
        active
          ? "border-[var(--color-primary)] bg-[var(--color-surface-raised)] shadow-[var(--shadow-card)]"
          : "border-transparent hover:border-[var(--color-border-default)] hover:bg-[var(--color-surface-raised)]",
      )}
      aria-current={active ? "true" : undefined}
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-control-track)] text-[var(--color-text-primary)]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-black text-[var(--color-text-primary)]">{entity.title}</span>
          {entity.featured ? <Badge variant="accent">Featured</Badge> : null}
          {entity.isNew ? <Badge variant="soft">New</Badge> : null}
        </span>
        <span className="mt-1 line-clamp-1 text-xs font-semibold text-[var(--color-text-tertiary)]">{entity.description}</span>
        <span className="mt-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">{getEntitySubtitle(entity)}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--color-text-tertiary)] transition group-hover:translate-x-0.5 group-hover:text-[var(--color-primary-text-strong)] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" aria-hidden />
    </button>
  );
}

export function GlobalSearchProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { recent } = useCoreActivity();
  const [isOpen, setIsOpen] = useState(false);
  const [{ status, entities }, setIndex] = useState<SearchIndexState>(EMPTY_INDEX);
  const inputAreaRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  /* The query Enter was pressed for before the index had loaded. */
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const shortcutLabel = useMemo(() => getShortcutLabel(), []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((value) => !value), []);

  useEffect(() => {
    setRecentQueries(readJsonArray<string>(RECENT_QUERIES_KEY).filter(Boolean).slice(0, 6));
    // Only visitors with old history pay for the full index here, and only once.
    if (hasLegacyCoreActivity()) {
      // If this fails the old history stays in place and the next page retries.
      loadSearchIndex().then(migrateLegacyCoreActivity, () => {});
    } else {
      migrateLegacyCoreActivity([]);
    }
  }, []);

  const loadIndex = useCallback(() => {
    setIndex((current) => (current.status === "ready" ? current : { ...EMPTY_INDEX, status: "loading" }));
    loadSearchIndex().then(
      (loaded) => setIndex({ status: "ready", entities: loaded }),
      () => setIndex({ ...EMPTY_INDEX, status: "error" }),
    );
  }, []);

  useEffect(() => {
    if (isOpen) loadIndex();
  }, [isOpen, loadIndex]);

  const retryLoad = () => {
    // The retry button is about to unmount, so move focus before it is lost.
    inputAreaRef.current?.querySelector("input")?.focus();
    loadIndex();
  };

  const recentEntities = useMemo(
    () =>
      recent
        .map((ref) => entities.find((entity) => entity.id === ref.id && entity.kind === ref.kind))
        .filter((entity): entity is CoreEntity => Boolean(entity))
        .slice(0, 6),
    [entities, recent],
  );

  /* One `view` event per visited entity route; the store dedupes rapid repeats. */
  useEffect(() => {
    if (!pathname) return;
    const visitedAt = Date.now();
    loadSearchRouteRefs().then(
      (refs) => {
        const match = refs.find((ref) => ref.href === pathname);
        if (match) recordCoreActivity(match, "view", visitedAt);
      },
      // Recent activity is a convenience; the page works without it.
      () => {},
    );
  }, [pathname]);

  const contextValue = useMemo(() => ({ open, close, toggle, isOpen }), [close, isOpen, open, toggle]);

  const results = useMemo(() => {
    if (!isOpen) return [];
    const trimmed = query.trim();
    if (!trimmed) {
      return entities.filter((entity) => entity.featured || entity.popular || entity.pinned).slice(0, 8);
    }
    return searchUnifiedEntities({ entities, query: trimmed }).slice(0, 10);
  }, [entities, query, isOpen]);

  const featuredQueries = useMemo(() => isOpen ? FEATURED_QUERIES.filter((term) => searchUnifiedEntities({ entities, query: term }).length > 0).slice(0, 6) : [], [entities, isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || document.querySelector("dialog:modal")) return;
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      const wantsCommandPalette = (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) || (!isTyping && event.key === "/");

      if (wantsCommandPalette) {
        event.preventDefault();
        open();
        return;
      }

    };

    const onOpenRequest = () => {
      if (!document.querySelector("dialog:modal")) open();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("darma:open-global-search", onOpenRequest);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("darma:open-global-search", onOpenRequest);
    };
  }, [open]);

  const persistQuery = useCallback((value: string) => {
    const trimmed = value.trim();
    if (trimmed.length < 2) return;
    setRecentQueries((current) => {
      const next = [trimmed, ...current.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())].slice(0, 6);
      writeJsonArray(RECENT_QUERIES_KEY, next);
      return next;
    });
  }, []);

  const selectEntity = useCallback(
    (entity: CoreEntity) => {
      persistQuery(query);
      recordCoreActivity(toCoreActivityRef(entity), "open");
      close();
      guardedNavigation(entity.href, () => router.push(entity.href));
    },
    [close, persistQuery, query, router],
  );

  /* Honour an early Enter once results exist, unless the visitor has moved on. */
  useEffect(() => {
    if (submittedQuery === null || (isOpen && status === "loading" && submittedQuery === query)) return;
    setSubmittedQuery(null);
    if (isOpen && status === "ready" && submittedQuery === query && results[0]) selectEntity(results[0]);
  }, [isOpen, query, results, selectEntity, status, submittedQuery]);

  const onDialogKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (!(event.target instanceof HTMLInputElement) || event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.key === "Escape") {
      // Chromium's search input clears its value before the dialog can cancel.
      event.preventDefault();
      close();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    }

    if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      selectEntity(results[activeIndex]);
    } else if (event.key === "Enter" && status === "loading" && query.trim()) {
      event.preventDefault();
      setSubmittedQuery(query);
    }
  };

  const trimmedQuery = query.trim();
  const resultCount = `${results.length} result${results.length === 1 ? "" : "s"}`;

  const applyQuery = (value: string) => {
    setQuery(value);
    open();
  };

  return (
    <GlobalSearchContext.Provider value={contextValue}>
      {children}
      {isOpen ? (
        <ModalDialog
          onDismiss={close}
          initialFocus="input"
          aria-labelledby="global-search-title"
          className="global-search-panel top-4 m-0 mx-auto flex max-h-[calc(100dvh-2rem)] w-[calc(100%_-_1.5rem)] max-w-3xl flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] shadow-2xl sm:top-10 sm:max-h-[calc(100dvh-5rem)]"
          onKeyDown={onDialogKeyDown}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border-subtle)] p-4 sm:p-5">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                <Command className="h-3.5 w-3.5" aria-hidden /> Darma command palette
              </p>
              <h2 id="global-search-title" className="mt-1 text-xl font-black tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-2xl">
                Search or jump anywhere
              </h2>
            </div>
            <button
              type="button"
              onClick={close}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-full)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] text-[var(--color-text-secondary)] transition hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] motion-reduce:transition-none"
              aria-label="Close search"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div ref={inputAreaRef} className="border-b border-[var(--color-border-subtle)] p-4 sm:p-5">
            <CoreSearchInput value={query} onChange={setQuery} placeholder="Search tools, projects, workflows, games…" label="Search Darma" />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--color-text-tertiary)]">
              <span className="rounded-[var(--radius-full)] border border-[var(--color-border-subtle)] px-2 py-1">{shortcutLabel}</span>
              <span>Open search</span>
              <span aria-hidden>•</span>
              <span>↑ ↓ navigate</span>
              <span aria-hidden>•</span>
              <span>Enter open</span>
              <span aria-hidden>•</span>
              <span>Esc close</span>
            </div>
          </div>

          <div className="global-search-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {!query.trim() && recentEntities.length ? (
              <section className="mb-5" aria-labelledby="global-search-recent-title">
                <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden />
                  <h3 id="global-search-recent-title">Recently opened</h3>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {recentEntities.slice(0, 4).map((entity) => (
                    <GlobalSearchResult key={`recent-${entity.kind}-${entity.id}`} entity={entity} active={false} onSelect={selectEntity} />
                  ))}
                </div>
              </section>
            ) : null}

            {!query.trim() && (featuredQueries.length || recentQueries.length) ? (
              <section className="mb-5" aria-label="Suggested searches">
                <div className="flex flex-wrap gap-2">
                  {[...recentQueries, ...featuredQueries].slice(0, 8).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => applyQuery(term)}
                      className="rounded-[var(--radius-full)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-3 py-1.5 text-xs font-bold text-[var(--color-text-secondary)] transition hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Always mounted: a live region has to exist before its text changes. */}
            <div role="status" className={status === "loading" ? "flex min-h-64 items-center justify-center gap-2 text-sm font-semibold text-[var(--color-text-secondary)]" : "sr-only"}>
              {status === "loading" ? <><Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />{submittedQuery === null ? "Loading search…" : "Loading search. The top result will open when it is ready."}</> : null}
              {status === "ready" ? (trimmedQuery ? resultCount : "Search is ready") : null}
            </div>

            {status === "error" ? (
              <div className="flex flex-col items-start gap-3">
                <InlineError>Search could not load. Check your connection, then try again.</InlineError>
                <Button variant="secondary" onClick={retryLoad}>Try again</Button>
              </div>
            ) : null}

            {status === "ready" && results.length ? (
              <section aria-labelledby="global-search-results-title">
                <h3 id="global-search-results-title" className="mb-2 text-xs font-black uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]">
                  {trimmedQuery ? resultCount : "Recommended jumps"}
                </h3>
                <div className="space-y-2" role="listbox" aria-label="Darma search results">
                  {results.map((entity, index) => (
                    <GlobalSearchResult key={`${entity.kind}-${entity.id}`} entity={entity} active={index === activeIndex} onSelect={selectEntity} />
                  ))}
                </div>
              </section>
            ) : null}

            {status === "ready" && !results.length ? (
              <CoreEmptyState
                title="No matching Darma result"
                description="Try a broader keyword like image, css, game, color, calculator, or puzzle."
                actionLabel="Clear search"
                onAction={() => setQuery("")}
              />
            ) : null}
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface-raised)] px-4 py-3 text-xs font-semibold text-[var(--color-text-tertiary)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span>Searches tools, projects, workflows, games, resources, paths, and careers.</span>
            <button type="button" onClick={() => { close(); const href = `/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`; guardedNavigation(href, () => router.push(href)); }} className="self-start font-bold text-[var(--color-primary-text-strong)] hover:underline focus-visible:shadow-[var(--focus-ring)] sm:self-auto">
              Open full search page
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </GlobalSearchContext.Provider>
  );
}

export function useGlobalSearch() {
  const context = useContext(GlobalSearchContext);
  if (!context) {
    throw new Error("useGlobalSearch must be used inside GlobalSearchProvider");
  }
  return context;
}

export function GlobalSearchButton({
  className,
  compact = false,
  showShortcut = !compact,
}: {
  className?: string;
  compact?: boolean;
  showShortcut?: boolean;
}) {
  const { open } = useGlobalSearch();
  const shortcutLabel = useMemo(() => getShortcutLabel(), []);

  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[var(--radius-full)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--color-text-primary)] shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] hover:shadow focus-visible:shadow-[var(--focus-ring)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        className,
      )}
      aria-keyshortcuts="Control+K Meta+K"
    >
      <Search className="h-4 w-4" aria-hidden />
      <span>Search{compact ? <span className="sr-only"> Darma</span> : " Darma"}</span>
      {showShortcut ? (
        <span aria-hidden className={`${compact ? "hidden xl:inline-flex" : "inline-flex"} rounded-[var(--radius-full)] bg-[var(--color-control-track)] px-2 py-0.5 text-xs text-[var(--color-text-tertiary)]`}>{shortcutLabel}</span>
      ) : null}
    </button>
  );
}
