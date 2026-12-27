"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { framePoints, moveOnScreen, rectFromPoints, rectInFrame, resizeByHandle, type Handle, type MarkRect, type MarkOf, type PageMark, type Point } from "./pageMarks";
import { markName } from "./markNames";
import { useNoTouchGestures } from "./useNoTouchGestures";

export type MarkAction = { move: Point } | { resize: number } | { remove: true } | { edit: true } | { deselect: true };

/** The pen people are drawing with. Width is in PDF points. */
export type Pen = { color: string; width: number; opacity: number; shape: (from: Point, points: Point[]) => Point[][] };

type Gesture =
  | { type: "pen"; pointerId: number; points: Point[] }
  | { type: "move"; pointerId: number; start: Point; screen: Point; mark: PageMark; moved: boolean }
  | { type: "resize"; pointerId: number; start: Point; mark: PageMark; handle: Handle }
  | { type: "background"; pointerId: number; start: Point; screen: Point; moved: boolean };

const CORNERS: Handle[] = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 }];
const EDGES: Handle[] = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
const SLOP = 4;
// Below this many pixels, handles on opposite sides would collide or hide the mark.
const ROOMY = 40;
// Both bundled fonts use 1000 units per em.
const UNITS = 1000;
export const DEFAULT_HIGHLIGHT = { width: 0.3, height: 0.028 };

/** The exported glyphs, drawn as outlines so the screen matches the PDF. */
function TextOutlines({ mark }: { mark: MarkOf<"text"> }) {
  const text = mark.shaped!;
  return (
    <svg {...mark.rect} viewBox={`0 0 ${text.width} ${text.height}`} preserveAspectRatio="none" fill={mark.color} data-text-outlines>
      {text.glyphs.map((glyph, index) => (
        // Font units point up; the screen points down.
        <path key={index} d={glyph.path} transform={`translate(${glyph.x} ${glyph.y}) scale(${mark.fontSize / UNITS} ${-mark.fontSize / UNITS})`} />
      ))}
    </svg>
  );
}

function InkLines({ strokes, size, color, width, opacity }: { strokes: Point[][]; size: { width: number; height: number }; color: string; width: number; opacity: number }) {
  return (
    <g fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity}>
      {/* One path, so lines that cross do not look darker, the same as in the PDF. */}
      <path d={strokes.map((stroke) => stroke.map(({ x, y }, at) => `${at ? "L" : "M"}${x * size.width} ${y * size.height}`).join("")).join("")} />
    </g>
  );
}

function InkMark({ mark }: { mark: MarkOf<"ink"> }) {
  const page = framePoints(mark.box, mark.angle);
  const size = { width: mark.rect.width * page.width, height: mark.rect.height * page.height };
  return <svg {...mark.rect} viewBox={`0 0 ${size.width} ${size.height}`} preserveAspectRatio="none" overflow="visible" data-ink><InkLines strokes={mark.strokes} size={size} color={mark.color} width={mark.width} opacity={mark.opacity} /></svg>;
}

export function MarkShapes({ marks, angle }: { marks: PageMark[]; angle: number }) {
  return (
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
      {marks.map((mark) => (
        <g key={mark.id} transform={`rotate(${angle - mark.angle} 0.5 0.5)`}>
          {mark.kind === "highlight"
            ? <rect {...mark.rect} fill={mark.color} opacity={mark.opacity} />
            : mark.kind === "ink" ? <InkMark mark={mark} />
            : mark.kind === "image" ? <image {...mark.rect} href={mark.src} opacity={mark.opacity} preserveAspectRatio="none" />
            : mark.kind === "text" && mark.shaped ? <TextOutlines mark={mark} />
            : mark.png && <image {...mark.rect} href={mark.png} preserveAspectRatio="none" />}
        </g>
      ))}
    </svg>
  );
}

export function MarkLayer({
  marks, angle, size, selectedId, drawing, placing, keepRatio, highlight, pen, points, onSelect, onCommit, onCreateHighlight, onStroke, onPlace, onAction,
}: {
  marks: PageMark[];
  angle: number;
  /** Page size on screen, in pixels. */
  size: { width: number; height: number };
  selectedId: string;
  /** Dragging on empty page draws a highlight. */
  drawing: boolean;
  /** A tap on empty page places something there. */
  placing: boolean;
  keepRatio: boolean;
  highlight: { color: string; opacity: number };
  /** When set, dragging anywhere on the page draws. Marks underneath cannot be grabbed. */
  pen?: Pen | null;
  /** Page size in PDF points. Needed to draw with a pen. */
  points?: { width: number; height: number };
  onStroke?: (strokes: Point[][]) => void;
  onSelect: (id: string) => void;
  onCommit: (mark: PageMark) => void;
  onCreateHighlight: (rect: MarkRect) => void;
  onPlace: (point: Point) => void;
  onAction: (id: string, action: MarkAction) => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [live, setLive] = useState<{ id: string; rect: MarkRect } | null>(null);
  const [band, setBand] = useState<MarkRect | null>(null);
  const [line, setLine] = useState<Point[][] | null>(null);
  // Dragging a mark or drawing a highlight is not a scroll. A swipe on the page is.
  useNoTouchGestures(layer, () => {
    const active = gesture.current;
    return Boolean(active && (active.type !== "background" || drawing));
  });
  const shown = marks.map((mark) => live?.id === mark.id ? { ...mark, rect: live.rect } : mark);

  // Fractions of the page box, so scroll, zoom and viewport size cancel out.
  function point(event: PointerEvent): Point {
    const box = layer.current!.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
  }

  function offset(event: PointerEvent, start: Point): Point {
    const next = point(event);
    return { x: next.x - start.x, y: next.y - start.y };
  }

  /** Every position since the last event, so fast lines stay smooth. */
  function penPoints(event: PointerEvent): Point[] {
    const box = layer.current!.getBoundingClientRect();
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const limit = (value: number) => Math.max(0, Math.min(1, value));
    return (events.length ? events : [event.nativeEvent]).map((item) => ({ x: limit((item.clientX - box.left) / box.width), y: limit((item.clientY - box.top) / box.height) }));
  }

  function result(event: PointerEvent, active: Exclude<Gesture, { type: "background" | "pen" }>): MarkRect {
    if (active.type === "move") return moveOnScreen(active.mark, angle, offset(event, active.start));
    const onScreen = rectInFrame(active.mark, angle);
    // Highlights always resize freely; text never stretches.
    const locked = active.mark.kind === "text" || (active.mark.kind !== "highlight" && keepRatio);
    const next = resizeByHandle(onScreen, active.handle, offset(event, active.start), locked);
    // The same transform maps the screen rectangle back into the mark's frame.
    return rectInFrame({ angle, rect: next }, active.mark.angle);
  }

  function reset() {
    gesture.current = null;
    setLive(null);
    setBand(null);
    setLine(null);
  }

  function start(event: PointerEvent, next: Gesture) {
    layer.current!.setPointerCapture(event.pointerId);
    gesture.current = next;
  }

  function onKeys(event: KeyboardEvent, id: string) {
    const step = event.shiftKey ? 0.05 : 0.005;
    const moves: Record<string, Point> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } };
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (moves[event.key]) onAction(id, { move: moves[event.key] });
    else if (event.key === "+" || event.key === "=") onAction(id, { resize: 1.1 });
    else if (event.key === "-") onAction(id, { resize: 0.9 });
    else if (event.key === "Delete" || event.key === "Backspace") onAction(id, { remove: true });
    else if (event.key === "Enter" || event.key === " ") onAction(id, { edit: true });
    else if (event.key === "Escape" && id === selectedId) {
      onAction(id, { deselect: true });
      event.stopPropagation();
    } else return;
    event.preventDefault();
  }

  return (
    <div
      ref={layer}
      data-mark-layer
      className={`absolute inset-0 ${drawing || pen ? "cursor-crosshair touch-pinch-zoom" : placing ? "cursor-crosshair" : ""}`}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget || !event.isPrimary || event.button !== 0) return;
        if (pen) {
          const points = penPoints(event);
          start(event, { type: "pen", pointerId: event.pointerId, points });
          setLine(pen.shape(points[0], points));
          return;
        }
        start(event, { type: "background", pointerId: event.pointerId, start: point(event), screen: { x: event.clientX, y: event.clientY }, moved: false });
      }}
      onPointerMove={(event) => {
        const active = gesture.current;
        if (!active || active.pointerId !== event.pointerId) return;
        if (active.type === "pen") {
          active.points.push(...penPoints(event));
          setLine(pen!.shape(active.points[0], active.points));
          return;
        }
        if (active.type === "resize") {
          setLive({ id: active.mark.id, rect: result(event, active) });
          return;
        }
        active.moved ||= Math.hypot(event.clientX - active.screen.x, event.clientY - active.screen.y) > SLOP;
        if (!active.moved) return;
        if (active.type === "move") setLive({ id: active.mark.id, rect: result(event, active) });
        else if (drawing) setBand(rectFromPoints(active.start, point(event)));
      }}
      onPointerUp={(event) => {
        const active = gesture.current;
        if (!active || active.pointerId !== event.pointerId) return;
        reset();
        if (active.type === "pen") {
          // The last event has the final place even when no move came before it.
          onStroke?.(pen!.shape(active.points[0], [...active.points, ...penPoints(event)]));
          return;
        }
        if (active.type === "background") {
          const end = point(event);
          if (drawing && active.moved) {
            const rect = rectFromPoints(active.start, end);
            if (rect.width > 0.01 && rect.height > 0.005) onCreateHighlight(rect);
          } else if (!active.moved) {
            if (selectedId) onSelect("");
            else if (drawing) onCreateHighlight(rectFromPoints(
              { x: Math.min(1 - DEFAULT_HIGHLIGHT.width, Math.max(0, end.x - DEFAULT_HIGHLIGHT.width / 2)), y: Math.max(0, end.y - DEFAULT_HIGHLIGHT.height / 2) },
              { x: Math.min(1, Math.max(DEFAULT_HIGHLIGHT.width, end.x + DEFAULT_HIGHLIGHT.width / 2)), y: end.y + DEFAULT_HIGHLIGHT.height / 2 },
            ));
            else if (placing) onPlace(end);
          }
          return;
        }
        if (active.type === "move" && !active.moved) return;
        const rect = result(event, active);
        onCommit({ ...active.mark, rect });
      }}
      onPointerCancel={reset}
      // After a tap, browsers send a late mouse event that would take focus away
      // from the text field the tap just opened.
      onTouchEnd={(event) => {
        if (event.target === event.currentTarget && (placing || drawing || pen)) event.preventDefault();
      }}
    >
      <MarkShapes marks={shown} angle={angle} />
      {band && (
        <span aria-hidden="true" className="pointer-events-none absolute border border-dashed border-[#7a5c00]" style={{ left: `${band.x * 100}%`, top: `${band.y * 100}%`, width: `${band.width * 100}%`, height: `${band.height * 100}%`, background: highlight.color, opacity: highlight.opacity }} />
      )}
      {line && pen && points ? (
        <svg aria-hidden="true" viewBox={`0 0 ${points.width} ${points.height}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full"><InkLines strokes={line} size={points} color={pen.color} width={pen.width} opacity={pen.opacity} /></svg>
      ) : null}
      {shown.map((mark, index) => {
        const rect = rectInFrame(mark, angle);
        const selected = mark.id === selectedId;
        const width = rect.width * size.width;
        const height = rect.height * size.height;
        const free = mark.kind === "highlight" || (mark.kind !== "text" && !keepRatio);
        // Edge handles only where they fit between the corners, which always work.
        const handles = !selected ? [] : [...CORNERS, ...(free ? EDGES.filter((edge) => (edge.x ? height : width) >= ROOMY) : [])];
        // Small marks get extra room to grab. Not while adding, when a tap means something else.
        const target = selected ? 44 : 24;
        const pad = { x: Math.max(0, (target - width) / 2), y: Math.max(0, (target - height) / 2) };
        return (
          <div
            key={mark.id}
            data-mark-id={mark.id}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${index + 1}. ${markName(mark)}. Arrow keys move, plus and minus resize, Enter edits, Delete removes.`}
            className={`absolute select-none scroll-m-6 ${pen ? "pointer-events-none" : "cursor-move"} ${selected ? "touch-none" : ""} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0b57d0] ${selected ? "z-10 shadow-[0_0_0_2px_#b9441a,0_0_0_4px_#fff,0_0_0_5.5px_#111]" : "hover:shadow-[0_0_0_1px_#b9441a,0_0_0_2px_#fff]"} ${mark.kind === "text" && !mark.png && !mark.shaped ? "border border-dashed border-[#b9441a] bg-white/70" : ""}`}
            style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }}
            onFocus={() => { if (!gesture.current && !selected) onSelect(mark.id); }}
            // A tap selects; a swipe scrolls and never gets here.
            onClick={() => { if (!selected) onSelect(mark.id); }}
            onDoubleClick={() => onAction(mark.id, { edit: true })}
            onKeyDown={(event) => onKeys(event, mark.id)}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return;
              event.stopPropagation();
              // On touch, only a mark that is already selected can be dragged.
              if (event.pointerType === "touch" && !selected) return;
              start(event, { type: "move", pointerId: event.pointerId, start: point(event), screen: { x: event.clientX, y: event.clientY }, mark: marks.find((entry) => entry.id === mark.id)!, moved: false });
              onSelect(mark.id);
            }}
          >
            {!drawing && !placing && (pad.x > 0 || pad.y > 0) && <span aria-hidden="true" className="absolute" style={{ inset: `${-pad.y}px ${-pad.x}px` }} />}
            {handles.map((handle) => {
              // The touch area sits outside the mark. Only a sliver overlaps, and none on small marks.
              const inset = { x: width >= ROOMY ? 4 : 0, y: height >= ROOMY ? 4 : 0 };
              const side = (at: number, overlap: number) => at < 0 ? `calc(-100% + ${overlap}px)` : at > 0 ? `${-overlap}px` : "-50%";
              const near = (at: number) => at < 0 ? "end" : at > 0 ? "start" : "center";
              return (
              // Pointer only. The panel's size buttons and + / - are the alternatives.
              <span
                key={`${handle.x},${handle.y}`}
                data-handle={`${handle.x},${handle.y}`}
                aria-hidden="true"
                className="absolute grid size-6 touch-none p-0.5 [@media(pointer:coarse)]:size-8"
                style={{
                  left: `${(handle.x + 1) * 50}%`,
                  top: `${(handle.y + 1) * 50}%`,
                  transform: `translate(${side(handle.x, inset.x)}, ${side(handle.y, inset.y)})`,
                  justifyItems: near(handle.x),
                  alignItems: near(handle.y),
                  cursor: !handle.x ? "ns-resize" : !handle.y ? "ew-resize" : handle.x === handle.y ? "nwse-resize" : "nesw-resize",
                }}
                onPointerDown={(event) => {
                  if (!event.isPrimary || event.button !== 0) return;
                  event.stopPropagation();
                  start(event, { type: "resize", pointerId: event.pointerId, start: point(event), mark: marks.find((entry) => entry.id === mark.id)!, handle });
                }}
              >
                <span className={`block border-2 border-[#b9441a] bg-white ${width < ROOMY || height < ROOMY ? "shadow-[0_0_0_1px_#fff,0_0_0_2px_#111]" : "shadow-[0_0_0_2px_#fff,0_0_0_3.5px_#111]"} ${handle.x && handle.y ? `${width < ROOMY || height < ROOMY ? "size-2" : "size-3"} rounded-full` : handle.x ? "h-4 w-2 rounded-sm" : "h-2 w-4 rounded-sm"}`} />
              </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
