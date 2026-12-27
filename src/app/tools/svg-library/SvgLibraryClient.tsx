"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, Heart, Search, X } from "lucide-react";
import { CodeOutputPanel } from "@/features/tools/components/CodeOutputPanel";
import { editableColors, filterEntries, fullHex, PAGE_SIZE, parseFavorites, previewPath, recolorSvg, type SvgEntry } from "./catalog";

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

function Preview({ entry, motion, scale = 100, customPath }: { entry: SvgEntry; motion: boolean; scale?: number; customPath?: string }) {
  const path = customPath ?? previewPath(entry, motion);
  if (entry.category === "Patterns") {
    return <div className="svg-library-tile" role="img" aria-label={`${entry.title} repeating pattern`} style={{ backgroundImage: `url("${path}")`, backgroundSize: scale === 100 ? "auto" : `${scale * 2}px auto` }} />;
  }
  // SVGs are inspected and served as isolated images, never injected as markup.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={path} alt={entry.title} loading="lazy" decoding="async" style={{ maxWidth: `${Math.min(scale, 100)}%`, maxHeight: `${Math.min(scale, 100)}%` }} />;
}

function Detail({ entry, motion, onClose }: { entry: SvgEntry; motion: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [background, setBackground] = useState(entry.category === "Loaders" ? "dark" : "light");
  const [scale, setScale] = useState(entry.specPath ? 100 : 80);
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
          {entry.specPath && <section className="svg-library-chart-info" aria-label="Chart example">
            <h3>Learn from this example</h3>
            {entry.description && <p>{entry.description}</p>}
            <p className="svg-library-muted">This SVG is a static chart. The original Vega-Lite specification includes the example data and visual encoding; use it with Vega-Lite to change the data.</p>
            <div className="svg-library-actions">
              <a href={entry.specPath} download={`${entry.id}.vl.json`}><Download size={16} aria-hidden /> Download chart spec</a>
              {entry.specSourceUrl && <a href={entry.specSourceUrl} target="_blank" rel="noreferrer">View example source <ExternalLink size={14} aria-hidden /></a>}
            </div>
          </section>}
          {entry.learningTopic && <section className="svg-library-chart-info" aria-label="Learning example">
            <h3>Learn from this example</h3>
            <p><strong>{entry.learningTopic}</strong> — inspect the source panel to see the SVG structure, then copy or download the standalone asset for your own experiments.</p>
            <p className="svg-library-muted">The gallery keeps the asset isolated as an image and preserves the upstream license and source link.</p>
          </section>}
          <dl className="svg-library-provenance">
            <dt>Creator</dt><dd>{entry.authorUrl ? <a href={entry.authorUrl} target="_blank" rel="noreferrer">{entry.author}</a> : entry.author}</dd>
            <dt>License</dt><dd><a href={entry.licensePath} target="_blank" rel="noreferrer">{entry.license} — notice</a></dd>
            <dt>Collection</dt><dd><a href={entry.homepage} target="_blank" rel="noreferrer">{entry.collectionName ?? entry.author}</a></dd>
            <dt>Source</dt><dd><a href={entry.sourceUrl} target="_blank" rel="noreferrer">View upstream <ExternalLink size={13} aria-hidden /></a></dd>
            <dt>Asset</dt><dd>{entry.adaptation}</dd>
            <dt>Size</dt><dd>{(entry.bytes / 1024).toFixed(1)} KB</dd>
          </dl>
          <h3>SVG techniques</h3>
          <div className="svg-library-tags">{entry.techniques.map((tag) => <code key={tag}>{tag}</code>)}</div>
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

export default function SvgLibraryClient({ entries }: { entries: SvgEntry[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [collection, setCollection] = useState("all");
  const [newOnly, setNewOnly] = useState(false);
  const [sort, setSort] = useState("featured");
  const [motionOnly, setMotionOnly] = useState(false);
  const [motion, setMotion] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SvgEntry | null>(null);
  const rawFavorites = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const favorites = useMemo(() => parseFavorites(rawFavorites), [rawFavorites]);
  const filtered = useMemo(() => filterEntries(entries, query, category, motionOnly, favoritesOnly, favorites, collection, newOnly, sort), [entries, query, category, motionOnly, favoritesOnly, favorites, collection, newOnly, sort]);
  const latestBatch = useMemo(() => entries.reduce((latest, entry) => Math.max(latest, entry.batch ?? 1), 1), [entries]);
  const categories = useMemo(() => [...new Set(entries.map((entry) => entry.category))], [entries]);
  const categoryCounts = useMemo(() => Object.fromEntries(categories.map((name) => [name, entries.filter((entry) => entry.category === name).length])), [categories, entries]);
  const collections = useMemo(() => [...new Map(entries.map((entry) => [entry.collection, entry.collectionName ?? entry.author])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [entries]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const gallery = useRef<HTMLElement>(null);

  function toggleFavorite(id: string) {
    const latest = parseFavorites(snapshot());
    saveFavorites(latest.includes(id) ? latest.filter((item) => item !== id) : [...latest, id]);
  }
  function changePage(value: number) {
    setPage(value);
    gallery.current?.scrollIntoView({ block: "start" });
  }
  function reset() {
    setQuery(""); setCategory("all"); setCollection("all"); setNewOnly(false); setSort("featured"); setFavoritesOnly(false); setMotionOnly(false); setPage(1);
  }

  return (
    <div className="svg-library">
      <div className="svg-library-intro"><p><strong>{entries.length} open SVGs</strong> · No registration · Free to download · Local favorites</p><span>Community artwork and reusable chart examples with source and license on every item.</span></div>
      <nav className="svg-library-categories" aria-label="Browse by category">
        <button type="button" aria-pressed={category === "all"} onClick={() => { setCategory("all"); setPage(1); }}>All <span>{entries.length}</span></button>
        {categories.map((name) => <button type="button" key={name} aria-pressed={category === name} onClick={() => { setCategory(name); setPage(1); }}>{name} <span>{categoryCounts[name]}</span></button>)}
      </nav>
      <div className="svg-library-toolbar">
        <label className="svg-library-search"><Search size={18} aria-hidden /><span className="sr-only">Search SVGs</span><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search car, flower, gradient, creator…" /></label>
        <label className="svg-library-filter"><span>Collection</span><select value={collection} onChange={(e) => { setCollection(e.target.value); setPage(1); }}><option value="all">All collections</option>{collections.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="svg-library-filter"><span>Sort</span><select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="featured">Featured mix</option><option value="newest">Newest</option><option value="title">A–Z</option></select></label>
        <div className="svg-library-toggles">
          <label><input type="checkbox" checked={newOnly} onChange={(e) => { setNewOnly(e.target.checked); setPage(1); }} /> New additions</label>
          <label><input type="checkbox" checked={motionOnly} onChange={(e) => { setMotionOnly(e.target.checked); setPage(1); }} /> Animated only</label>
          <label><input type="checkbox" checked={favoritesOnly} onChange={(e) => { setFavoritesOnly(e.target.checked); setPage(1); }} /> Saved ({favorites.length})</label>
          <label><input type="checkbox" checked={motion} onChange={(e) => setMotion(e.target.checked)} /> Play motion</label>
        </div>
      </div>
      <div className="svg-library-result-line"><p role="status"><strong>{filtered.length}</strong> of {entries.length} SVGs{filtered.length > 0 && ` · Page ${current} of ${pages}`}</p><button type="button" onClick={reset}>Clear filters</button></div>
      <section ref={gallery} className="svg-library-grid" aria-label="SVG gallery">
        {visible.map((entry) => {
          const favorite = favorites.includes(entry.id);
          return (
            <article className="svg-library-card" key={entry.id}>
              <button type="button" className={`svg-library-preview svg-library-card-preview ${entry.category === "Loaders" ? "svg-library-bg-dark" : ""}`} aria-label={`View ${entry.title}`} onClick={() => setSelected(entry)}><Preview entry={entry} motion={motion} /></button>
              <div className="svg-library-card-body">
                <div className="svg-library-card-title"><button type="button" className="svg-library-title-button" onClick={() => setSelected(entry)}>{entry.title}</button><button type="button" className="svg-library-icon-button" aria-label={`${favorite ? "Remove saved" : "Save"} ${entry.title}`} aria-pressed={favorite} onClick={() => toggleFavorite(entry.id)}>{favorite ? <Check size={19} aria-hidden /> : <Heart size={19} aria-hidden />}</button></div>
                <p className="svg-library-muted">{entry.category}{entry.animated ? " · Motion" : ""}{(entry.batch ?? 1) === latestBatch ? " · New" : ""}</p>
                <p className="svg-library-attribution">{entry.author} · {entry.license}</p>
                <a className="svg-library-download" href={entry.assetPath} download={`${entry.id}.svg`}><Download size={15} aria-hidden /> SVG download<span className="sr-only"> {entry.title}</span></a>
              </div>
            </article>
          );
        })}
      </section>
      {!visible.length && <div className="svg-library-empty"><h2>No matching SVGs</h2><p>Try a different keyword or clear your filters.</p><button type="button" onClick={reset}>Clear filters</button></div>}
      {pages > 1 && <nav className="svg-library-pagination" aria-label="Gallery pages"><button type="button" disabled={current === 1} onClick={() => changePage(current - 1)}><ChevronLeft size={18} aria-hidden /> Previous</button><span>Page {current} of {pages}</span><button type="button" disabled={current === pages} onClick={() => changePage(current + 1)}>Next <ChevronRight size={18} aria-hidden /></button></nav>}
      {selected && <Detail key={selected.id} entry={selected} motion={motion} onClose={() => setSelected(null)} />}
    </div>
  );
}
