"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Check, ChevronLeft, ChevronRight, Highlighter, ImageIcon, Layers, Minus, MousePointer2, PenLine, PenTool, Plus, Redo2, Trash2, Type, Undo2, X } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { HighlightSettings, InkSettings, MarkActions, MarkList, OpacityField, TextSettings, type InkStyle } from "./EditorPanels";
import { editorButton, editorHint, editorPrimary, pressed } from "@/features/pdf/page/editorStyles";
import { drawText, readPageImage, turnImage } from "./markImages";
import { loadTextFonts, textFonts } from "@/features/pdf/textFonts";
import { shapeText, unsupportedCharacters } from "@/features/pdf/textLayout";
import { DEFAULT_HIGHLIGHT, MarkLayer, type MarkAction, type Pen } from "@/features/pdf/page/MarkLayer";
import { markName } from "@/features/pdf/page/markNames";
import {
  applyDraft, findFreeRect, framePoints, frameStrokes, HIGHLIGHT_COLORS, INK_NAMES, isEmptyText, moveOnScreen, pageStrokes, rectInFrame, resizeByHandle, shapeStrokes, simplifyStroke, TEXT_COLORS,
  type InkShape, type MarkDraft, type MarkOf, type MarkRect, type PageMark, type Point, type TextStyle,
} from "@/features/pdf/page/pageMarks";
import { PageView, type ViewSurface, type ZoomSetting } from "@/features/pdf/page/PageView";
import { SignaturePanel, type Signature } from "./SignaturePanel";

export type EditorTool = "select" | "highlight" | "text" | "signature" | "image" | "draw";
/** Work in the editor that is not on the page yet. */
export type Unapplied = { draft: MarkDraft | null; signature: Signature | null };

const TOOLS = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "highlight", label: "Highlight", icon: Highlighter },
  { id: "text", label: "Text", icon: Type },
  { id: "signature", label: "Sign", icon: PenLine },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "draw", label: "Draw", icon: PenTool },
] as const;
const MAX_MARKS = 20;
const WIDE = "(min-width: 64rem) and (min-height: 34rem)";

function useWide() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/** Re-renders a text mark after its content or style changes, keeping its top-left corner. */
function withText(mark: MarkOf<"text">, patch: Partial<TextStyle>): MarkOf<"text"> {
  const next = { ...mark, ...patch };
  const page = framePoints(next.box, next.angle);
  if (!next.text.trim()) return { ...next, png: "", label: "", shaped: undefined, unsupported: undefined, rect: { ...next.rect, width: 0.25, height: next.fontSize * 1.4 / page.height } };
  const fonts = textFonts();
  if (!fonts) return mark;
  const unsupported = unsupportedCharacters(fonts, next.text);
  // The one picture fallback: a character the bundled fonts cannot draw. The panel says so.
  const image = unsupported.length ? drawText(next, page.width * 0.92) : shapeText(fonts, next, page.width * 0.92);
  const fit = Math.min(1, page.width / image.width, page.height / image.height);
  const width = image.width * fit / page.width;
  const height = image.height * fit / page.height;
  return {
    ...next, label: next.text.trim(),
    png: "png" in image ? image.png : "",
    shaped: "glyphs" in image ? image : undefined,
    unsupported: unsupported.length ? unsupported : undefined,
    rect: { width, height, x: Math.max(0, Math.min(next.rect.x, 1 - width)), y: Math.max(0, Math.min(next.rect.y, 1 - height)) },
  };
}

export function PageEditor({
  document, initialTool = "select", pageId, pageNumber, rotation, position, total, source, marks, signatures,
  canUndo, canRedo, visibleHeight, onUnapplied, onMarks, onSignatures, onUndo, onRedo, onStep, onClose,
}: {
  document: PDFDocumentProxy;
  /** The tool to start with, when the person already said what they want to do. */
  initialTool?: EditorTool;
  pageId: string;
  pageNumber: number;
  rotation: number;
  position: number;
  total: number;
  source: string;
  marks: PageMark[];
  signatures: Signature[];
  canUndo: boolean;
  canRedo: boolean;
  /** Height left above an on-screen keyboard. */
  visibleHeight?: number;
  /** Reports typing, adjusting or placing that is not yet written to the page. */
  onUnapplied: (unapplied: Unapplied | null) => void;
  /** Each call is one history step. Calls made together apply in order. */
  onMarks: (update: (marks: PageMark[]) => PageMark[]) => void;
  onSignatures: (signatures: Signature[]) => void;
  onUndo: () => void;
  onRedo: () => void;
  onStep: (offset: number) => void;
  onClose: () => void;
}) {
  const wide = useWide();
  const [tool, setTool] = useState<EditorTool>(initialTool);
  const [surface, setSurface] = useState<ViewSurface | null>(null);
  const [zoom, setZoom] = useState<ZoomSetting>(() => ({ mode: window.matchMedia(WIDE).matches ? "page" : "width" }));
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState<MarkDraft | null>(null);
  const [pending, setPending] = useState<Signature | null>(null);
  // On a small screen, starting with a tool shows the same options as pressing it.
  const [sheet, setSheet] = useState<"panel" | "list" | null>(() =>
    !window.matchMedia(WIDE).matches && (initialTool === "signature" || initialTool === "image" || (initialTool === "text" && !textFonts())) ? "panel" : null);
  const [listOpen, setListOpen] = useState(true);
  const [keepRatio, setKeepRatio] = useState(true);
  const [highlight, setHighlight] = useState<{ color: string; opacity: number }>({ color: HIGHLIGHT_COLORS[0].value, opacity: 0.35 });
  const [textStyle, setTextStyle] = useState<Omit<TextStyle, "text">>({ fontSize: 14, color: TEXT_COLORS[0].value, align: "left" });
  const [ink, setInk] = useState<InkStyle>({ color: TEXT_COLORS[0].value, width: 2, opacity: 1 });
  const [shape, setShape] = useState<InkShape>("pen");
  // The drawing that new pen lines join. Undo still takes back one line at a time.
  const [inkId, setInkId] = useState("");
  const [imageError, setImageError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  /** The picture to replace, or empty for a new one. */
  const replacing = useRef("");
  const [announcement, setAnnouncement] = useState("");
  const [focusText, setFocusText] = useState(0);
  const root = useRef<HTMLElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const sheetOpener = useRef<HTMLElement | null>(null);
  const [fontState, setFontState] = useState<"loading" | "ready" | "failed">(() => textFonts() ? "ready" : "loading");

  const shown = draft
    ? draft.isNew ? [...marks, draft.mark] : marks.map((mark) => mark.id === draft.mark.id ? draft.mark : mark)
    : marks;
  const selected = shown.find((mark) => mark.id === selectedId);
  // A new text box with nothing in it is not a mark yet.
  const counted = draft?.isNew && isEmptyText(draft.mark) ? marks : shown;
  const full = shown.length >= MAX_MARKS;

  useEffect(() => {
    if (fontState !== "loading") return;
    let active = true;
    loadTextFonts().then(() => { if (active) setFontState("ready"); }, () => { if (active) setFontState("failed"); });
    return () => { active = false; };
  }, [fontState]);

  useEffect(() => {
    if (focusText) textarea.current?.focus();
  }, [focusText]);

  // Keep the selection in view when it grows, or a sheet or the keyboard shrinks the page.
  const { width: selectedWidth = 0, height: selectedHeight = 0 } = selected?.rect ?? {};
  useEffect(() => {
    if (!selectedId) return;
    const timer = window.setTimeout(() => {
      root.current?.querySelector(`[data-mark-id="${selectedId}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [selectedId, selectedWidth, selectedHeight, sheet, visibleHeight, surface?.scale]);

  // Focus moves into a sheet when it opens, so keyboard users land in it.
  useEffect(() => {
    const body = root.current?.querySelector<HTMLElement>("[data-sheet-body]");
    if (!sheet || !body || body.contains(window.document.activeElement) || window.document.activeElement?.tagName === "TEXTAREA") return;
    body.querySelector<HTMLElement>("button, input, textarea, select")?.focus({ preventScroll: true });
  }, [sheet]);

  // Undo, Cancel and placing a signature can remove the focused control. Without
  // this, focus leaves the editor and its keyboard shortcuts stop working.
  useEffect(() => {
    if (window.document.activeElement !== window.document.body) return;
    root.current?.querySelector<HTMLElement>('[data-tool="select"]')?.focus({ preventScroll: true });
  }, [marks, draft, pending]);

  function announce(message: string) {
    setAnnouncement(message);
  }

  /** Writes the draft into the page. Safe to call when there is none. */
  function commit() {
    if (!draft) return;
    const { mark, isNew } = draft;
    setDraft(null);
    const empty = isEmptyText(mark);
    if (empty && selectedId === mark.id) setSelectedId("");
    if (isNew ? empty : marks.includes(mark)) return;
    onMarks((list) => applyDraft(list, draft));
    if (empty) announce("Removed the empty text. Undo restores it.");
  }

  function select(id: string) {
    if (id === selectedId) return;
    commit();
    setSelectedId(id);
    if (!id && !wide) setSheet(null);
  }

  /** Changes a mark now. A text draft being edited absorbs the change instead. */
  function update(mark: PageMark) {
    if (draft?.mark.id === mark.id) setDraft({ ...draft, mark });
    else onMarks((list) => list.map((entry) => entry.id === mark.id ? mark : entry));
  }

  function add(mark: PageMark) {
    commit();
    onMarks((list) => [...list, mark]);
    setSelectedId(mark.id);
    announce(`Added ${markName(mark)}.`);
  }

  function base() {
    return { id: crypto.randomUUID(), angle: surface!.angle, box: surface!.box };
  }

  function taken() {
    return marks.map((mark) => rectInFrame(mark, surface!.angle));
  }

  /** A rectangle of this size centred on a tapped point, kept on the page. */
  function around(point: Point, width: number, height: number): MarkRect {
    return { width, height, x: Math.max(0, Math.min(1 - width, point.x - width / 2)), y: Math.max(0, Math.min(1 - height, point.y - height / 2)) };
  }

  function addHighlight(rect?: MarkRect) {
    if (!surface || full) return;
    add({ ...base(), kind: "highlight", ...highlight, rect: rect ?? findFreeRect(DEFAULT_HIGHLIGHT, taken(), { x: 0.08, y: 0.18 }) });
  }

  function addText(point?: Point) {
    if (!surface || full || fontState !== "ready") return;
    commit();
    const height = textStyle.fontSize * 1.4 / surface.height;
    const rect = point
      ? { width: 0.25, height, x: Math.min(0.75, Math.max(0, point.x)), y: Math.max(0, Math.min(1 - height, point.y - height / 2)) }
      : findFreeRect({ width: 0.25, height }, taken(), { x: 0.08, y: 0.08 });
    const mark: PageMark = { ...base(), kind: "text", text: "", ...textStyle, png: "", label: "", rect };
    setDraft({ mark, isNew: true });
    setSelectedId(mark.id);
    if (!wide) openSheet("panel");
    setFocusText((value) => value + 1);
  }

  function placeSignature(signature: Signature, point?: Point) {
    if (!surface || full) return;
    const tall = 0.32 * surface.aspect / signature.aspect;
    const factor = Math.min(1, 0.14 / tall);
    const size = { width: 0.32 * factor, height: tall * factor };
    add({ ...base(), kind: "signature", label: signature.label, png: signature.png, rect: point ? around(point, size.width, size.height) : findFreeRect(size, taken(), { x: 0.56, y: 0.76 }) });
    setPending(null);
    setTool("select");
    setSheet(null);
  }

  function addStrokes(raw: Point[][]) {
    if (!surface) return;
    const strokes = shape === "pen" ? raw.map((stroke) => simplifyStroke(stroke)) : raw;
    const edge = { x: ink.width / 2 / surface.width, y: ink.width / 2 / surface.height };
    const open = shape === "pen" ? marks.find((mark): mark is MarkOf<"ink"> => mark.id === inkId && mark.kind === "ink" && mark.angle === surface.angle && mark.color === ink.color && mark.width === ink.width && mark.opacity === ink.opacity) : undefined;
    if (open) {
      const joined = { ...open, ...frameStrokes([...pageStrokes(open), ...strokes], edge) };
      onMarks((list) => list.map((mark) => mark.id === open.id ? joined : mark));
      announce("Added a line to the drawing.");
      return;
    }
    if (full) return;
    commit();
    const mark: PageMark = { ...base(), kind: "ink", ...ink, label: INK_NAMES[shape], ...frameStrokes(strokes, edge) };
    onMarks((list) => [...list, mark]);
    setInkId(shape === "pen" ? mark.id : "");
    announce(`Added ${markName(mark)}.`);
  }

  /** For anyone who cannot drag: a shape in a free place, ready to move and resize. */
  function addShape(kind: Exclude<InkShape, "pen">) {
    if (!surface || full) return;
    const free = findFreeRect({ width: 0.3, height: 0.12 }, taken(), { x: 0.1, y: 0.2 });
    const strokes = shapeStrokes(kind, { x: free.x, y: free.y + (kind === "line" || kind === "arrow" ? free.height : 0) }, { x: free.x + free.width, y: free.y + (kind === "line" || kind === "arrow" ? 0 : free.height) }, surface.aspect);
    add({ ...base(), kind: "ink", ...ink, label: INK_NAMES[kind], ...frameStrokes(strokes, { x: ink.width / 2 / surface.width, y: ink.width / 2 / surface.height }) });
    setTool("select");
  }

  async function chooseImage(file: File) {
    setImageError("");
    try {
      const { src, aspect } = await readPageImage(file);
      if (!surface) return;
      const old = marks.find((mark): mark is MarkOf<"image"> => mark.id === replacing.current && mark.kind === "image");
      const label = `Image: ${file.name.length > 40 ? `${file.name.slice(0, 40)}…` : file.name}`;
      // Fractions of the page: a picture's height depends on the page's shape too.
      const fit = (width: number, limit: number) => { const height = width * surface.aspect / aspect; const scale = Math.min(1, limit / height); return { width: width * scale, height: height * scale }; };
      if (old) {
        const seen = rectInFrame(old, surface.angle);
        const size = fit(seen.width, seen.height);
        const mark = { ...old, src, label, rect: rectInFrame({ angle: surface.angle, rect: { x: seen.x, y: seen.y, ...size } }, old.angle) };
        onMarks((list) => list.map((entry) => entry.id === old.id ? mark : entry));
        announce("Replaced the image.");
        return;
      }
      if (full) return;
      add({ ...base(), kind: "image", src, label, opacity: 1, rect: findFreeRect(fit(0.4, 0.4), taken(), { x: 0.3, y: 0.3 }) });
      setTool("select");
      if (!wide) setSheet(null);
    } catch (problem) {
      setImageError(problem instanceof Error ? problem.message : "Your browser could not open this image.");
    }
  }

  async function turn(mark: MarkOf<"image">) {
    if (!surface) return;
    const src = await turnImage(mark.src).catch(() => null);
    if (!src) return;
    const seen = rectInFrame(mark, surface.angle);
    // The same size in points, turned around its middle and kept on the page.
    const size = { width: seen.height / surface.aspect, height: seen.width * surface.aspect };
    const scale = Math.min(1, 1 / size.width, 1 / size.height);
    const rect = around({ x: seen.x + seen.width / 2, y: seen.y + seen.height / 2 }, size.width * scale, size.height * scale);
    onMarks((list) => list.map((entry) => entry.id === mark.id ? { ...mark, src, rect: rectInFrame({ angle: surface.angle, rect }, mark.angle) } : entry));
    announce("Turned the image.");
  }

  function chooseSignature(signature: Signature) {
    commit();
    setSelectedId("");
    setPending(signature);
    setSheet(null);
    // The three most recent, in memory only, so another page can reuse them.
    onSignatures([signature, ...signatures.filter((entry) => entry.png !== signature.png)].slice(0, 3));
    announce("Tap the page where the signature should go, or choose Place automatically.");
  }

  function editText(patch: Partial<TextStyle>) {
    if (selected?.kind !== "text") return;
    const style = { fontSize: patch.fontSize ?? selected.fontSize, color: patch.color ?? selected.color, align: patch.align ?? selected.align };
    setTextStyle(style);
    setDraft({ mark: withText(selected, patch), isNew: draft?.mark.id === selected.id && draft.isNew });
  }

  function remove(id: string) {
    const mark = shown.find((entry) => entry.id === id);
    if (!mark) return;
    if (draft?.mark.id === id) {
      setDraft(null);
      if (!draft.isNew) onMarks((list) => list.filter((entry) => entry.id !== id));
    } else {
      commit();
      onMarks((list) => list.filter((entry) => entry.id !== id));
    }
    setSelectedId("");
    if (!wide && sheet === "panel") setSheet(null);
    announce(`Removed ${markName(mark)}. Undo restores it.`);
    root.current?.querySelector<HTMLElement>('[data-tool="select"]')?.focus();
  }

  function duplicate(id: string) {
    const mark = shown.find((entry) => entry.id === id);
    if (!mark || !surface || full || isEmptyText(mark)) return;
    const onScreen = rectInFrame(mark, surface.angle);
    const free = findFreeRect({ width: onScreen.width, height: onScreen.height }, shown.map((entry) => rectInFrame(entry, surface.angle)), { x: onScreen.x, y: onScreen.y + onScreen.height + 0.02 });
    add({ ...mark, id: crypto.randomUUID(), rect: rectInFrame({ angle: surface.angle, rect: free }, mark.angle) });
  }

  function move(mark: PageMark, offset: Point) {
    if (!surface) return;
    update({ ...mark, rect: moveOnScreen(mark, surface.angle, offset) });
  }

  function scaleMark(mark: PageMark, rect: MarkRect): PageMark {
    // Text is resized by changing its font size, so it stays editable and sharp.
    if (mark.kind !== "text") return { ...mark, rect };
    const ratio = rect.height / mark.rect.height;
    const fontSize = Math.max(6, Math.min(96, Math.round(mark.fontSize * ratio)));
    return withText({ ...mark, rect }, { fontSize });
  }

  function resize(mark: PageMark, factor: number) {
    const rect = resizeByHandle(mark.rect, { x: 1, y: 1 }, { x: mark.rect.width * (factor - 1), y: mark.rect.height * (factor - 1) }, true);
    update(scaleMark(mark, rect));
  }

  function stretch(mark: PageMark, width: number, height: number) {
    if (!surface) return;
    const next = resizeByHandle(rectInFrame(mark, surface.angle), { x: width ? 1 : 0, y: height ? 1 : 0 }, { x: width, y: height }, false);
    update({ ...mark, rect: rectInFrame({ angle: surface.angle, rect: next }, mark.angle) });
  }

  function openSheet(kind: "panel" | "list") {
    sheetOpener.current = window.document.activeElement as HTMLElement | null;
    setSheet(kind);
  }

  function closeSheet() {
    commit();
    setSheet(null);
    const opener = sheetOpener.current;
    window.setTimeout(() => {
      if (opener?.isConnected) opener.focus();
      else root.current?.querySelector<HTMLElement>('[data-tool="select"]')?.focus();
    });
  }

  function chooseTool(next: EditorTool) {
    commit();
    setPending(null);
    setInkId("");
    setImageError("");
    if (next !== "select") setSelectedId("");
    // Pressing an active tool again on a small screen opens or closes its options.
    if (!wide) {
      if (next === "signature" || next === "image") openSheet("panel");
      else if (next === "draw" && tool === "draw") openSheet("panel");
      else if (next === "highlight" && tool === "highlight") openSheet("panel");
      // Shows that the fonts are loading, or lets people try again.
      else if (next === "text" && fontState !== "ready") openSheet("panel");
      else setSheet(null);
    }
    setTool(next);
  }

  function markAction(id: string, action: MarkAction) {
    const mark = shown.find((entry) => entry.id === id);
    if (!mark) return;
    if ("move" in action) move(mark, action.move);
    else if ("resize" in action) resize(mark, action.resize);
    else if ("remove" in action) remove(id);
    else if ("deselect" in action) select("");
    else {
      select(id);
      if (!wide) openSheet("panel");
      if (mark.kind === "text") setFocusText((value) => value + 1);
    }
  }

  // Done, Escape and the browser's back gesture all unmount the editor, so save here.
  const latestCommit = useRef(commit);
  useEffect(() => { latestCommit.current = commit; });
  useEffect(() => () => latestCommit.current(), []);

  function step(offset: number) {
    commit();
    setSelectedId("");
    onStep(offset);
  }

  function undo() {
    // An unapplied change is the most recent thing done, so Undo discards it first.
    if (dirty) {
      setDraft(null);
      if (draft!.isNew) {
        setSelectedId("");
        if (!wide) setSheet(null);
      }
    } else if (canUndo) {
      setDraft(null);
      onUndo();
    }
  }

  // Redoing over an unapplied change would throw that change away.
  function redo() {
    if (!canRedo || dirty) return;
    setDraft(null);
    onRedo();
  }

  const dirty = Boolean(draft && !marks.includes(draft.mark));
  const unsavedDraft = dirty && !(draft!.isNew && isEmptyText(draft!.mark)) ? draft : null;
  useLayoutEffect(() => {
    onUnapplied(unsavedDraft || pending ? { draft: unsavedDraft, signature: pending } : null);
  }, [unsavedDraft, pending, onUnapplied]);
  useEffect(() => () => onUnapplied(null), [onUnapplied]);
  // Typing with a keyboard up, or a very short screen: give the room to the page and sheet.
  const room = visibleHeight ?? Number.POSITIVE_INFINITY;
  const cramped = !wide && room < 520;
  const percent = surface ? Math.round(surface.scale * 100) : 100;
  const zoomBy = (factor: number) => setZoom({ mode: "custom", scale: Math.max(0.25, Math.min(4, (surface?.scale ?? 1) * factor)) });

  const pen: Pen | null = tool === "draw" && surface && (!full || (shape === "pen" && inkId)) ? {
    ...ink, shape: (from, points) => shape === "pen" ? [points.length > 1 ? points : [from, from]] : shapeStrokes(shape, from, points.at(-1)!, surface.aspect),
  } : null;

  const undoRedo = (
    <div className="flex gap-1">
      <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" className={editorButton} aria-disabled={!canUndo && !dirty} onClick={undo}><Undo2 aria-hidden className="size-4" /></button>
      <button type="button" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" className={editorButton} aria-disabled={!canRedo || dirty} onClick={redo}><Redo2 aria-hidden className="size-4" /></button>
    </div>
  );
  const pageNav = (
    <div role="group" aria-label="Pages" className="flex items-center gap-1">
      <button type="button" aria-label="Previous page" className={editorButton} disabled={position <= 1} onClick={() => step(-1)}><ChevronLeft aria-hidden className="size-4" /></button>
      <p className="min-w-7 text-center text-sm font-semibold" aria-live="polite"><span className="sr-only">Page </span>{position}<span aria-hidden="true">/</span><span className="sr-only"> of </span>{total}</p>
      <button type="button" aria-label="Next page" className={editorButton} disabled={position >= total} onClick={() => step(1)}><ChevronRight aria-hidden className="size-4" /></button>
    </div>
  );
  const zoomControls = (
    <div role="group" aria-label="Zoom" className="flex items-center justify-center gap-0.5 sm:gap-1">
      <button type="button" aria-label="Zoom out" title="Zoom out" className={editorButton} disabled={percent <= 25} onClick={() => zoomBy(0.8)}><Minus aria-hidden className="size-4" /></button>
      <span className="min-w-10 text-center text-sm font-semibold">{percent}%</span>
      <button type="button" aria-label="Zoom in" title="Zoom in" className={editorButton} disabled={percent >= 400} onClick={() => zoomBy(1.25)}><Plus aria-hidden className="size-4" /></button>
      <button type="button" aria-pressed={zoom.mode === "width"} className={`${editorButton} ${pressed} text-xs sm:text-sm`} onClick={() => setZoom({ mode: "width" })}>Fit width</button>
      <button type="button" aria-pressed={zoom.mode === "page"} className={`${editorButton} ${pressed} text-xs sm:text-sm`} onClick={() => setZoom({ mode: "page" })}>Fit page</button>
    </div>
  );

  const toolButtons = TOOLS.map(({ id, label, icon: Icon }) => (
    <button key={id} type="button" data-tool={id} aria-pressed={tool === id} className={`${editorButton} ${pressed} min-w-0 flex-col gap-0.5 px-1 py-1.5 text-xs`} onClick={() => chooseTool(id)}>
      {/* An open panel needs the room, so small screens show only the pictures. */}
      <Icon aria-hidden className="size-5" /> <span className={!wide && sheet ? "sr-only sm:not-sr-only" : ""}>{label}</span>
    </button>
  ));

  const actions = selected && (
    <MarkActions
      key={selected.id}
      mark={selected}
      onMove={(offset) => move(selected, offset)}
      onResize={(factor) => resize(selected, factor)}
      onStretch={(width, height) => stretch(selected, width, height)}
      onDuplicate={() => duplicate(selected.id)}
      onRemove={() => remove(selected.id)}
    />
  );

  let panelTitle = "Properties";
  let panel = <p className={editorHint}>Select a mark on the page to edit it, or choose a tool.</p>;
  const fontNotice = fontState === "failed" ? (
    <div role="alert" className="grid grid-cols-1 gap-2 text-sm">
      <p>The text fonts could not be loaded. Check your connection.</p>
      <button type="button" className={editorButton} onClick={() => setFontState("loading")}>Try again</button>
    </div>
  ) : fontState === "loading" ? <p role="status" className={editorHint}>Loading text fonts…</p> : null;

  if (fontNotice && (selected?.kind === "text" || (!selected && tool === "text"))) {
    panelTitle = "Text";
    panel = fontNotice;
  } else if (selected?.kind === "text") {
    panelTitle = "Text";
    panel = (
      <div className="grid grid-cols-1 gap-3">
        {selected.unsupported && (
          <p role="status" className="rounded-lg border border-[var(--color-border-default)] p-2 text-sm">
            The fonts here cannot write <span dir="auto">{selected.unsupported.slice(0, 8).join(" ")}</span>. This text will be saved as a picture, so it cannot be selected, searched or read aloud.
          </p>
        )}
        <TextSettings style={selected} compact={!wide} textareaRef={textarea} onChange={editText}
          onDone={() => { commit(); if (!wide) setSheet(null); if (!isEmptyText(selected)) announce("Text applied."); }}
          onCancel={() => { setDraft(null); if (draft?.isNew) setSelectedId(""); if (!wide) setSheet(null); }} />
        {actions}
      </div>
    );
  } else if (selected?.kind === "highlight") {
    panelTitle = "Highlight";
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <HighlightSettings color={selected.color} opacity={selected.opacity}
          onColor={(color) => { setHighlight({ ...highlight, color }); setDraft(null); onMarks((list) => list.map((entry) => entry.id === selected.id ? { ...selected, color } : entry)); }}
          onOpacity={(opacity) => { setHighlight({ ...highlight, opacity }); setDraft({ mark: { ...selected, opacity }, isNew: false }); }}
          onOpacityEnd={commit} />
        <p className={editorHint}>Covers a rectangle. It does not select the text underneath.</p>
        {actions}
      </div>
    );
  } else if (selected?.kind === "ink") {
    panelTitle = selected.label;
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <InkSettings style={selected} onEnd={commit}
          onChange={(patch) => { setInk({ ...ink, ...patch }); if ("opacity" in patch) setDraft({ mark: { ...selected, ...patch }, isNew: false }); else { setDraft(null); onMarks((list) => list.map((entry) => entry.id === selected.id ? { ...selected, ...patch } : entry)); } }} />
        {actions}
      </div>
    );
  } else if (selected) {
    panelTitle = selected.label;
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={keepRatio} onChange={(event) => setKeepRatio(event.currentTarget.checked)} />
          Keep proportions when resizing
        </label>
        {selected.kind === "image" ? (
          <>
            <OpacityField value={selected.opacity} onChange={(opacity) => setDraft({ mark: { ...selected, opacity }, isNew: false })} onEnd={commit} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={editorButton} onClick={() => { commit(); void turn(selected); }}>Turn right</button>
              <button type="button" className={editorButton} onClick={() => { replacing.current = selected.id; imageInput.current?.click(); }}>Replace</button>
            </div>
            {imageError ? <p role="alert" className="text-sm font-semibold">{imageError}</p> : null}
          </>
        ) : null}
        {actions}
      </div>
    );
  } else if (tool === "highlight") {
    panelTitle = "Highlight";
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <p className={editorHint}>Drag on the page to draw a rectangle, or tap to drop one. It does not select the text underneath. To scroll with one finger, switch to Select.</p>
        <HighlightSettings {...highlight} onColor={(color) => setHighlight({ ...highlight, color })} onOpacity={(opacity) => setHighlight({ ...highlight, opacity })} />
        <button type="button" className={editorButton} aria-disabled={full} onClick={() => addHighlight()}>Add highlight without drawing</button>
      </div>
    );
  } else if (tool === "text") {
    panelTitle = "Text";
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <p className={editorHint}>Click or tap the page where the text should start.</p>
        <button type="button" className={editorButton} aria-disabled={full} onClick={() => addText()}>Add text without clicking the page</button>
      </div>
    );
  } else if (tool === "image") {
    panelTitle = "Image";
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <p className={editorHint}>Add a logo, photo or stamp. See-through parts of a PNG stay see-through. Hidden details, such as where a photo was taken, are left out.</p>
        <button type="button" className={editorPrimary} aria-disabled={full} onClick={() => { if (full) return; replacing.current = ""; imageInput.current?.click(); }}>Choose an image</button>
        {imageError ? <p role="alert" className="text-sm font-semibold">{imageError}</p> : null}
      </div>
    );
  } else if (tool === "draw") {
    panelTitle = "Draw";
    panel = (
      <div className="grid grid-cols-1 gap-3">
        <p className={editorHint}>{shape === "pen" ? "Draw on the page with a mouse, finger or pen. Lines join one drawing." : "Drag on the page to draw the shape."} To move or remove it, switch to Select.</p>
        <InkSettings style={ink} shape={shape} onShape={(next) => { setShape(next); setInkId(""); }} onChange={(patch) => setInk({ ...ink, ...patch })} />
        {shape === "pen"
          ? inkId ? <button type="button" className={editorButton} onClick={() => setInkId("")}>Start a new drawing</button> : null
          : <button type="button" className={editorButton} aria-disabled={full} onClick={() => addShape(shape)}>Add {INK_NAMES[shape].toLowerCase()} without drawing</button>}
      </div>
    );
  } else if (tool === "signature") {
    panelTitle = "Visible signature";
    panel = pending
      ? (
        <div className="grid grid-cols-1 gap-2">
          <p className="text-sm">Click or tap the page where the signature should go.</p>
          <button type="button" className={editorPrimary} onClick={() => placeSignature(pending)}>Place automatically</button>
          <button type="button" className={editorButton} onClick={() => setPending(null)}>Choose a different signature</button>
        </div>
      )
      : <SignaturePanel saved={signatures} onChoose={chooseSignature} onForget={(id) => onSignatures(signatures.filter((entry) => entry.id !== id))} />;
  }

  const list = (
    <MarkList
      marks={counted}
      selectedId={selectedId}
      onSelect={(id) => {
        setTool("select");
        setPending(null);
        select(id);
        if (!wide) setSheet("panel");
      }}
      onDuplicate={duplicate}
      onRemove={remove}
    />
  );

  return (
    <section
      ref={root}
      aria-label="Page editor"
      className="flex h-full min-w-0 flex-col overflow-y-auto"
      style={{ "--editor-height": visibleHeight ? `${visibleHeight}px` : "100dvh" } as CSSProperties}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        // Text fields keep their own shortcuts, including native undo.
        const typing = target.matches("textarea, select, input:not([type=range]):not([type=checkbox])");
        if (event.key === "Escape" && !wide && sheet) {
          event.preventDefault();
          event.stopPropagation();
          closeSheet();
        } else if (!typing && (event.ctrlKey || event.metaKey)) {
          const key = event.key.toLowerCase();
          if (key === "z" && !event.shiftKey) undo();
          else if ((key === "z" && event.shiftKey) || key === "y") redo();
          else return;
          event.preventDefault();
        }
      }}
    >
      <p role="status" className="sr-only">{announcement}</p>
      <input ref={imageInput} type="file" accept="image/*" hidden data-image-input onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void chooseImage(file); }} />
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-1 gap-y-1 border-b border-[var(--color-border-default)] px-1.5 py-1.5 sm:gap-x-3 sm:px-2">
        <div className="hidden min-w-0 flex-1 lg:block">
          <h2 className="text-base font-bold leading-tight">Edit page</h2>
          <p className="truncate text-xs text-[var(--color-text-secondary)]" title={source}>{source} · Source page {pageNumber}</p>
        </div>
        <h2 className="sr-only lg:hidden">Edit page</h2>
        {pageNav}
        {wide && zoomControls}
        <div className="flex gap-1">
          {undoRedo}
          <button type="button" data-autofocus className={editorPrimary} onClick={onClose}><Check aria-hidden className="size-4 [@media(max-width:23rem)]:hidden" /> Done</button>
        </div>
      </header>

      <div className={`flex min-h-0 flex-1 ${wide ? "flex-row" : "flex-col [@media(max-height:34rem)_and_(min-width:40rem)]:flex-row"}`}>
        {wide && (
          <div role="toolbar" aria-label="Editing tools" aria-orientation="vertical" className="flex w-[4.5rem] shrink-0 flex-col gap-1.5 overflow-y-auto border-r border-[var(--color-border-default)] p-1.5">
            {toolButtons}
          </div>
        )}
        <PageView
          document={document}
          pageNumber={pageNumber}
          rotation={rotation}
          zoom={zoom}
          // Opening a sheet or keyboard covers the page; it should not shrink it too.
          holdFit={!wide && (Boolean(sheet) || cramped)}
          label={`PDF page ${position} of ${total}`}
          onSurface={setSurface}
          onBackgroundClick={() => select("")}
        >
          {(view) => (
            <MarkLayer
              key={pageId}
              marks={shown}
              angle={view.angle}
              size={{ width: view.width * view.scale, height: view.height * view.scale }}
              selectedId={selectedId}
              drawing={tool === "highlight" && !full}
              placing={((tool === "text" && fontState === "ready") || Boolean(pending)) && !full}
              keepRatio={keepRatio}
              highlight={highlight}
              onSelect={select}
              onCommit={(mark) => {
                const before = shown.find((entry) => entry.id === mark.id)!;
                update(mark.kind === "text" && mark.rect.height !== before.rect.height ? scaleMark(before, mark.rect) : mark);
              }}
              pen={pen}
              points={{ width: view.width, height: view.height }}
              onStroke={addStrokes}
              onCreateHighlight={addHighlight}
              onPlace={(point) => pending ? placeSignature(pending, point) : addText(point)}
              onAction={markAction}
            />
          )}
        </PageView>
        {wide && (
          <aside aria-label="Properties and marks" className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-[var(--color-border-default)]">
            <div className="grid content-start gap-2 p-3">
              <h3 className="text-sm font-bold">{panelTitle}</h3>
              {panel}
              {full && <p className="text-sm">This page has {MAX_MARKS} marks. Remove one to add another.</p>}
            </div>
            <div className="border-t border-[var(--color-border-default)] p-3">
              <h3><button type="button" aria-expanded={listOpen} className={`${editorButton} w-full justify-between`} onClick={() => setListOpen(!listOpen)}>Marks on this page ({counted.length}) <span aria-hidden="true">{listOpen ? "▴" : "▾"}</span></button></h3>
              {listOpen && <div className="mt-2">{list}</div>}
            </div>
          </aside>
        )}

      {!wide && (
        <div className="shrink-0 [@media(max-height:34rem)_and_(min-width:40rem)]:flex [@media(max-height:34rem)_and_(min-width:40rem)]:w-80 [@media(max-height:34rem)_and_(min-width:40rem)]:min-h-0 [@media(max-height:34rem)_and_(min-width:40rem)]:flex-col [@media(max-height:34rem)_and_(min-width:40rem)]:justify-end [@media(max-height:34rem)_and_(min-width:40rem)]:overflow-y-auto [@media(max-height:34rem)_and_(min-width:40rem)]:border-l [@media(max-height:34rem)_and_(min-width:40rem)]:border-[var(--color-border-default)]">
          {sheet ? (
            <section aria-label={sheet === "list" ? "Marks on this page" : panelTitle} className={`flex ${sheet === "panel" && tool === "signature" ? "max-h-[min(calc(var(--editor-height)*0.66),30rem)]" : "max-h-[min(calc(var(--editor-height)*0.46),24rem)]"} min-h-32 flex-col [@media(max-height:34rem)_and_(min-width:40rem)]:max-h-none [@media(max-height:34rem)_and_(min-width:40rem)]:flex-1 rounded-t-2xl border-t border-[var(--color-border-strong)] bg-[var(--color-surface-base)] shadow-[0_-6px_16px_rgba(0,0,0,0.12)]`}>
              <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-1">
                <h3 className="text-sm font-bold">{sheet === "list" ? `Marks on this page (${counted.length})` : panelTitle}</h3>
                <button type="button" aria-label="Close panel" className={editorButton} onClick={closeSheet}><X aria-hidden className="size-4" /></button>
              </div>
              <div data-sheet-body className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-2 pt-1">
                {sheet === "list" ? list : panel}
              </div>
            </section>
          ) : (selected || pending || tool === "highlight" || tool === "text" || tool === "draw") && (
            <div className="flex items-center gap-2 border-t border-[var(--color-border-default)] px-2 py-1.5">
              <p className="min-w-0 flex-1 truncate text-sm font-semibold" dir="auto">
                {selected ? markName(selected) : pending ? "Tap the page to sign" : tool === "text" ? "Tap the page to type" : tool === "draw" ? (shape === "pen" ? "Draw on the page" : `Drag to draw: ${INK_NAMES[shape].toLowerCase()}`) : "Drag to highlight"}
              </p>
              {selected ? (
                <>
                  <button type="button" className={editorPrimary} onClick={() => { openSheet("panel"); if (selected.kind === "text") setFocusText((value) => value + 1); }}>Edit</button>
                  <button type="button" className={editorButton} aria-label="Remove" onClick={() => remove(selected.id)}><Trash2 aria-hidden className="size-4" /></button>
                </>
              ) : pending ? (
                <>
                  <button type="button" className={editorPrimary} onClick={() => placeSignature(pending)}>Place for me</button>
                  <button type="button" className={editorButton} aria-label="Cancel placing" onClick={() => setPending(null)}><X aria-hidden className="size-4" /></button>
                </>
              ) : (
                <button type="button" className={editorButton} onClick={() => tool === "text" ? addText() : openSheet("panel")}>{tool === "text" ? "Add here" : "Options"}</button>
              )}
            </div>
          )}
          <div className={`border-t border-[var(--color-border-default)] px-1 py-1 ${sheet && room < 720 ? "hidden" : ""}`}>{zoomControls}</div>
          <div role="toolbar" aria-label="Editing tools" className={`${sheet && cramped ? "hidden" : "grid"} ${sheet ? "grid-cols-7" : "grid-cols-4 sm:grid-cols-7"} gap-1 border-t border-[var(--color-border-default)] p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]`}>
            {toolButtons}
            <button type="button" aria-expanded={sheet === "list"} className={`${editorButton} min-w-0 flex-col gap-0.5 px-1 py-1.5 text-xs`} onClick={() => sheet === "list" ? closeSheet() : (commit(), openSheet("list"))}>
              <Layers aria-hidden className="size-5" /> <span className={sheet ? "sr-only sm:not-sr-only" : ""}>Marks {counted.length || ""}</span>
            </button>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
