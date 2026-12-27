"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, Heart, Search, X } from "lucide-react";
import { CodeOutputPanel } from "@/features/tools/components/CodeOutputPanel";
import { editableColors, filterEntries, fullHex, NO_FILTERS, PAGE_SIZE, parseFavorites, previewPath, recolorSvg, type SvgDetails, type SvgFacets, type SvgFilters, type SvgIndex, type SvgIndexEntry } from "./catalog";

const STORAGE_KEY = "darma:svg-library:favorites:v1";
const STORAGE_EVENT = "darma:svg-library:favorites";
const EMPTY = "[]";
let memorySnapshot: string | null = null;

function snapshot() {
  if (memorySnapshot !== null) return memorySnapshot;
  try { return localStorage.getItem(STORAGE_KEY) ?? EMPTY; } catch { return EMPTY; }
}
function subscribe(callback: () => void) {
  const onStorage = () => { memorySnapshot = null; callback(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}
function saveFavorites(ids: string[]) {
  memorySnapshot = JSON.stringify(ids);
  try { localStorage.setItem(STORAGE_KEY, memorySnapshot); } catch { /* Session fallback. */ }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

async function loadIndex() {
  const file = await import("./catalog/index.json");
  return (file.default as unknown as SvgIndex).entries;
}
async function loadDetails(entry: SvgIndexEntry) {
  const file: { default: SvgDetails[] } = await import(`./catalog/${entry.collection}.json`);
  const details = file.default.find((item) => item.id === entry.id);
  if (!details) throw new Error(`No details for ${entry.id}`);
  return details;
}

function Preview({ entry, motion, scale = 100, customPath }: { entry: SvgIndexEntry; motion: boolean; scale?: number; customPath?: string }) {
  const path = customPath ?? previewPath(entry, motion);
  if (entry.category === "Patterns") {
    return <div className="svg-library-tile" role="img" aria-label={`${entry.title} repeating pattern`} style={{ backgroundImage: `url("${path}")`, backgroundSize: scale === 100 ? "auto" : `${scale * 2}px auto` }} />;
  }
  // SVGs are inspected and served as isolated images, never injected as markup.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={path} alt={entry.title} className={entry.mono && !customPath?.startsWith("data:") ? "svg-library-mono" : undefined} loading="lazy" decoding="async" style={{ maxWidth: `${Math.min(scale, 100)}%`, maxHeight: `${Math.min(scale, 100)}%` }} />;
}

function Detail({ entry, collectionName, motion, onClose }: { entry: SvgIndexEntry; collectionName: string; motion: boolean; onClose: () => void }) {
  const [details, setDetails] = useState<SvgDetails | null>(null);
  const [detailsFailed, setDetailsFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [background, setBackground] = useState(entry.category === "Loaders" ? "dark" : "light");
  const [scale, setScale] = useState(entry.style === "chart" ? 100 : 80);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [replay, setReplay] = useState(0);
  const [detailMotion, setDetailMotion] = useState(motion);
  const colors = useMemo(() => !entry.animated && code.length < 100_000 ? editableColors(code) : [], [code, entry.animated]);
  const exportCode = useMemo(() => recolorSvg(code, changes), [code, changes]);
  const edited = exportCode !== code;
  const customPath = edited ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(exportCode)}` : undefined;
  function downloadEdited() {
    const url = URL.createObjectURL(new Blob([exportCode], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${entry.id}-customized.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(entry.assetPath, { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error("Could not load SVG"); return res.text(); })
      .then(setCode)
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load SVG"); });
    return () => controller.abort();
  }, [entry.assetPath]);
  useEffect(() => {
    let active = true;
    loadDetails(entry).then((value) => { if (active) setDetails(value); }, () => { if (active) setDetailsFailed(true); });
    return () => { active = false; };
  }, [entry]);

  return (
    <dialog ref={dialog} className="svg-library-dialog" aria-labelledby="svg-library-detail-title" onClose={onClose}>
      <header className="svg-library-detail-header">
        <div><p className="svg-library-muted">{entry.category}</p><h2 id="svg-library-detail-title">{entry.title}</h2></div>
        <button type="button" className="svg-library-icon-button" aria-label="Close details" onClick={() => dialog.current?.close()}><X size={20} aria-hidden /></button>
      </header>
      <div className="svg-library-detail-grid">
        <section aria-label="Preview and attribution">
          <div className={`svg-library-preview svg-library-detail-preview svg-library-bg-${background}`}>
            <Preview key={replay} entry={entry} motion={detailMotion} scale={scale} customPath={customPath ?? (detailMotion && entry.animated && replay > 0 ? `${entry.assetPath}?replay=${replay}` : undefined)} />
          </div>
          <div className="svg-library-preview-controls">
            <label>Background <select value={background} onChange={(e) => setBackground(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option><option value="checker">Checkerboard</option></select></label>
            <label>Preview size <input type="range" min="30" max="100" value={scale} onChange={(e) => setScale(Number(e.target.value))} /></label>
          </div>
          {entry.animated && <div className="svg-library-preview-controls"><label><input type="checkbox" checked={detailMotion} onChange={(e) => setDetailMotion(e.target.checked)} /> Play animation</label>{detailMotion && <button className="svg-library-small-action" type="button" onClick={() => setReplay((n) => n + 1)}>Replay animation</button>}</div>}
          {colors.length > 0 && <fieldset className="svg-library-colors">
            <legend>Customize colors</legend>
            <div className="svg-library-swatches">{colors.map((color) => <label key={color}><input type="color" aria-label={`Replace ${color}`} value={changes[color] ?? fullHex(color)} onChange={(e) => { const value = e.target.value; setChanges((prev) => ({ ...prev, [color]: value })); setCopyStatus(""); }} /><span>{changes[color] ?? fullHex(color)}</span></label>)}</div>
            <button className="svg-library-small-action" type="button" disabled={!edited} onClick={() => { setChanges({}); setCopyStatus(""); }}>Reset colors</button>
          </fieldset>}
          {details?.specPath && <section className="svg-library-chart-info" aria-label="Chart example">
            <h3>Learn from this example</h3>
            {details.description && <p>{details.description}</p>}
            <p className="svg-library-muted">This SVG is a static chart. The original Vega-Lite specification includes the example data and visual encoding; use it with Vega-Lite to change the data.</p>
            <div className="svg-library-actions">
              <a href={details.specPath} download={`${entry.id}.vl.json`}><Download size={16} aria-hidden /> Download chart spec</a>
              {details.specSourceUrl && <a href={details.specSourceUrl} target="_blank" rel="noreferrer">View example source <ExternalLink size={14} aria-hidden /></a>}
            </div>
          </section>}
          {details?.learningTopic && <section className="svg-library-chart-info" aria-label="Learning example">
            <h3>Learn from this example</h3>
            <p><strong>{details.learningTopic}</strong>. Inspect the source panel to see the SVG structure, then copy or download the standalone asset for your own experiments.</p>
            <p className="svg-library-muted">The gallery keeps the asset isolated as an image and preserves the upstream license and source link.</p>
          </section>}
          <dl className="svg-library-provenance">
            <dt>Creator</dt><dd>{details?.authorUrl ? <a href={details.authorUrl} target="_blank" rel="noreferrer">{entry.author}</a> : entry.author}</dd>
            <dt>License</dt><dd>{details ? <a href={details.licensePath} target="_blank" rel="noreferrer">{entry.license} (notice)</a> : entry.license}</dd>
            {details?.attribution && <><dt>Credit to include</dt><dd>{details.attribution}</dd></>}
            <dt>Collection</dt><dd>{details ? <a href={details.homepage} target="_blank" rel="noreferrer">{collectionName}</a> : collectionName}</dd>
            {details && <>
              <dt>Source</dt><dd><a href={details.sourceUrl} target="_blank" rel="noreferrer">View upstream <ExternalLink size={13} aria-hidden /></a></dd>
              <dt>Asset</dt><dd>{details.adaptation}</dd>
              <dt>Size</dt><dd>{(details.bytes / 1024).toFixed(1)} KB</dd>
            </>}
          </dl>
          {!details && (detailsFailed
            ? <p role="alert">The source link and license notice could not be loaded. Check your connection, then close this and try again.</p>
            : <p className="svg-library-muted">Loading source and license details…</p>)}
          {details && <>
            <h3>SVG techniques</h3>
            <div className="svg-library-tags">{details.techniques.map((tag) => <code key={tag}>{tag}</code>)}</div>
          </>}
        </section>
        <section className="svg-library-code-panel" aria-label="SVG source">
          {error ? <p role="alert">{error}. You can still open the original source link.</p> : code ? (
            <CodeOutputPanel
              title={edited ? "Customized SVG" : "SVG source"}
              description={edited ? "Color edits are reflected in this export." : "Read-only SVG markup with syntax highlighting."}
              tabs={[{ id: "svg", label: "SVG", language: "markup", filename: `${entry.id}.svg`, code: exportCode }]}
              defaultTab="svg"
              actions={edited ? <a className="svg-library-code-action" href={entry.assetPath} download={`${entry.id}.svg`}>Original SVG</a> : undefined}
              onDownload={() => { if (edited) { downloadEdited(); return; } const link = document.createElement("a"); link.href = entry.assetPath; link.download = `${entry.id}.svg`; link.click(); }}
              className="svg-library-code-output"
            />
          ) : <p className="svg-library-code-loading">Loading SVG…</p>}
          <p role="status" className="svg-library-muted">{copyStatus || (edited ? "Color edits are included in copied and downloaded SVG. Keep the source license notice." : "Background and preview size do not change the export.")}</p>
        </section>
      </div>
    </dialog>
  );
}

const VARIANT_LABEL = { outline: "Outline", filled: "Filled" };

const Card = memo(function Card({ entry, collectionName, isNew, favorite, motion, onOpen, onToggleFavorite }: {
  entry: SvgIndexEntry; collectionName: string; isNew: boolean; favorite: boolean; motion: boolean;
  onOpen: (entry: SvgIndexEntry) => void; onToggleFavorite: (id: string) => void;
}) {
  return (
    <article className="svg-library-card">
      <button type="button" className={`svg-library-preview svg-library-card-preview ${entry.category === "Loaders" ? "svg-library-bg-dark" : ""}`} aria-label={`View ${entry.title}`} onClick={() => onOpen(entry)}><Preview entry={entry} motion={motion} /></button>
      <div className="svg-library-card-body">
        <div className="svg-library-card-title"><button type="button" className="svg-library-title-button" onClick={() => onOpen(entry)}>{entry.title}</button><button type="button" className="svg-library-icon-button" aria-label={`${favorite ? "Remove saved" : "Save"} ${entry.title}`} aria-pressed={favorite} onClick={() => onToggleFavorite(entry.id)}>{favorite ? <Check size={19} aria-hidden /> : <Heart size={19} aria-hidden />}</button></div>
        <p className="svg-library-muted">{entry.category}{entry.animated ? " · Motion" : ""}{isNew ? " · New" : ""}</p>
        <ul className="svg-library-badges" aria-label="Collection and variant"><li>{collectionName}</li>{entry.variant && <li>{VARIANT_LABEL[entry.variant]}</li>}</ul>
        <p className="svg-library-attribution">{entry.author} · {entry.license}</p>
        <a className="svg-library-download" href={entry.assetPath} download={`${entry.id}.svg`}><Download size={15} aria-hidden /> SVG download<span className="sr-only"> {entry.title}</span></a>
      </div>
    </article>
  );
});

type ListFilter = "category" | "collection" | "variant" | "style" | "license";

export default function SvgLibraryClient({ firstPage, facets, total, latestBatch, collections }: {
  firstPage: SvgIndexEntry[]; facets: SvgFacets; total: number; latestBatch: number; collections: Record<string, string>;
}) {
  const [entries, setEntries] = useState<SvgIndexEntry[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filters, setFilters] = useState<SvgFilters>(NO_FILTERS);
  const [motion, setMotion] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SvgIndexEntry | null>(null);
  const rawFavorites = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const favorites = useMemo(() => parseFavorites(rawFavorites), [rawFavorites]);
  // Typing stays responsive because results may lag one step behind the search box.
  const applied = useDeferredValue(filters);
  // Saving an item only changes the results when they are limited to saved items.
  const savedIds = applied.favoritesOnly ? favorites : undefined;
  const filtered = useMemo(() => (entries ? filterEntries(entries, applied, savedIds, latestBatch) : null), [entries, applied, savedIds, latestBatch]);
  const gallery = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    loadIndex().then((list) => { if (active) setEntries(list); }, () => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, []);

  // Until the index arrives, the first page is all there is to show.
  const waiting = !filtered && (page > 1 || Object.keys(NO_FILTERS).some((key) => applied[key as keyof SvgFilters] !== NO_FILTERS[key as keyof SvgFilters]));
  const count = filtered?.length ?? total;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered ? filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE) : waiting ? [] : firstPage;

  function change(next: Partial<SvgFilters>) {
    setFilters((previous) => ({ ...previous, ...next }));
    setPage(1);
  }
  const toggleFavorite = useCallback((id: string) => {
    const latest = parseFavorites(snapshot());
    saveFavorites(latest.includes(id) ? latest.filter((item) => item !== id) : [...latest, id]);
  }, []);
  function changePage(value: number) {
    setPage(value);
    gallery.current?.scrollIntoView({ block: "start" });
  }
  function reset() {
    setFilters(NO_FILTERS);
    setPage(1);
  }
  const listFilter = (name: ListFilter, label: string, all: string, options: SvgFacets["categories"], className = "") => (
    <label className={`svg-library-filter ${className}`}><span>{label}</span>
      <select value={filters[name]} onChange={(event) => change({ [name]: event.target.value })}>
        <option value="all">{all}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label} ({option.count})</option>)}
      </select>
    </label>
  );
  const emptyHint = filters.favoritesOnly && !favorites.length
    ? "You have not saved any SVGs on this device yet. Use the heart on a card to save one."
    : filters.query ? "Try a different or shorter keyword, or clear your filters." : "No SVG matches all of these filters. Remove one, or clear them all.";

  return (
    <div className="svg-library">
      <div className="svg-library-intro"><p><strong>{total} open SVGs</strong> · No registration · Free to download · Local favorites</p><span>Community artwork and reusable chart examples with source and license on every item.</span></div>
      <nav className="svg-library-categories" aria-label="Browse by category">
        <button type="button" aria-pressed={filters.category === "all"} onClick={() => change({ category: "all" })}>All <span>{total}</span></button>
        {facets.categories.map(({ value, label, count: size }) => <button type="button" key={value} aria-pressed={filters.category === value} onClick={() => change({ category: value })}>{label} <span>{size}</span></button>)}
      </nav>
      <div className="svg-library-toolbar">
        <label className="svg-library-search"><Search size={18} aria-hidden /><span className="sr-only">Search SVGs</span><input type="search" value={filters.query} onChange={(event) => change({ query: event.target.value })} placeholder="Search car, flower, gradient, creator…" /></label>
        <div className="svg-library-filters">
          {listFilter("category", "Category", "All categories", facets.categories, "svg-library-category-select")}
          {listFilter("collection", "Collection", "All collections", facets.collections)}
          {listFilter("variant", "Variant", "All variants", facets.variants)}
          {listFilter("style", "Style", "All styles", facets.styles)}
          {listFilter("license", "License", "All licenses", facets.licenses)}
          <label className="svg-library-filter"><span>Sort</span><select value={filters.sort} onChange={(event) => change({ sort: event.target.value })}><option value="featured">{filters.query.trim() ? "Best match" : "Featured mix"}</option><option value="newest">Newest</option><option value="title">A–Z</option></select></label>
        </div>
        <div className="svg-library-toggles">
          <label><input type="checkbox" checked={filters.newOnly} onChange={(event) => change({ newOnly: event.target.checked })} /> New additions</label>
          <label><input type="checkbox" checked={filters.motionOnly} onChange={(event) => change({ motionOnly: event.target.checked })} /> Animated only</label>
          <label><input type="checkbox" checked={filters.favoritesOnly} onChange={(event) => change({ favoritesOnly: event.target.checked })} /> Saved ({favorites.length})</label>
          <label><input type="checkbox" checked={motion} onChange={(event) => setMotion(event.target.checked)} /> Play motion</label>
        </div>
      </div>
      <div className="svg-library-result-line"><p role="status">{waiting ? (loadFailed ? "Results are not available." : "Loading the full library…") : <><strong>{count}</strong> of {total} SVGs{count > 0 && ` · Page ${current} of ${pages}`}</>}</p><button type="button" onClick={reset}>Clear filters</button></div>
      <section ref={gallery} className="svg-library-grid" aria-label="SVG gallery">
        {visible.map((entry) => (
          <Card key={entry.id} entry={entry} collectionName={collections[entry.collection]} isNew={(entry.batch ?? 1) === latestBatch} favorite={favorites.includes(entry.id)} motion={motion} onOpen={setSelected} onToggleFavorite={toggleFavorite} />
        ))}
      </section>
      {loadFailed && <div className="svg-library-empty" role="alert"><h2>The full library did not load</h2><p>Search, filters and other pages need it. Check your connection, then reload the page.</p><button type="button" onClick={() => window.location.reload()}>Reload the page</button></div>}
      {filtered && !visible.length && <div className="svg-library-empty"><h2>No matching SVGs</h2><p>{emptyHint}</p><button type="button" onClick={reset}>Clear filters</button></div>}
      {pages > 1 && !waiting && <nav className="svg-library-pagination" aria-label="Gallery pages"><button type="button" disabled={current === 1} onClick={() => changePage(current - 1)}><ChevronLeft size={18} aria-hidden /> Previous</button><span>Page {current} of {pages}</span><button type="button" disabled={current === pages} onClick={() => changePage(current + 1)}>Next <ChevronRight size={18} aria-hidden /></button></nav>}
      {selected && <Detail key={selected.id} entry={selected} collectionName={collections[selected.collection]} motion={motion} onClose={() => setSelected(null)} />}
    </div>
  );
}
