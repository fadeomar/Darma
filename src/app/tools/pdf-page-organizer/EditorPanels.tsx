"use client";

import { useState, type ReactNode, type Ref } from "react";
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Circle, Copy, Highlighter, ImageIcon, Minus, MoveUpRight, PenLine, PenTool, Plus, Square, Trash2, Type } from "lucide-react";
import { editorButton, editorDanger, editorHint, editorInput, editorPrimary, pressed } from "@/features/pdf/page/editorStyles";
import { markName } from "@/features/pdf/page/markNames";
import { HIGHLIGHT_COLORS, INK_NAMES, isEmptyText, TEXT_COLORS, type InkShape, type PageMark, type Point, type TextStyle } from "@/features/pdf/page/pageMarks";

const STEP = 0.01;

export function Swatches({ label, inline, colors, value, onChange }: {
  label: string;
  /** Label beside the colours, for short sheets. */
  inline?: boolean;
  colors: ReadonlyArray<{ name: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className={inline ? "flex flex-wrap items-center justify-between gap-x-2 gap-y-1" : "grid grid-cols-1 gap-1"}>
      <span aria-hidden="true" className="text-sm font-bold">{label}</span>
      <div className={`flex flex-wrap ${inline ? "gap-1.5" : "gap-2"}`}>
        {colors.map((color) => (
          <button key={color.value} type="button" aria-label={color.name} title={color.name} aria-pressed={value === color.value} className={`${editorButton} ${pressed} size-11 px-0`} onClick={() => onChange(color.value)}>
            <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full border border-[#6b7280] text-xs font-black ${value === color.value ? "ring-2 ring-[var(--color-text-primary)] ring-offset-1" : ""}`} style={{ background: color.value }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function HighlightSettings({ color, opacity, onColor, onOpacity, onOpacityEnd }: {
  color: string;
  opacity: number;
  onColor: (value: string) => void;
  onOpacity: (value: number) => void;
  onOpacityEnd?: () => void;
}) {
  return (
    <>
      <Swatches label="Highlight colour" colors={HIGHLIGHT_COLORS} value={color} onChange={onColor} />
      <label className="grid gap-1 text-sm font-bold">
        Opacity {Math.round(opacity * 100)}%
        <input type="range" min={15} max={70} step={5} value={Math.round(opacity * 100)} className="min-h-11 w-full accent-[var(--color-primary)]"
          onChange={(event) => onOpacity(Number(event.currentTarget.value) / 100)}
          onPointerUp={onOpacityEnd} onKeyUp={onOpacityEnd} onBlur={onOpacityEnd} />
      </label>
    </>
  );
}

export function OpacityField({ value, min = 10, onChange, onEnd }: { value: number; min?: number; onChange: (value: number) => void; onEnd?: () => void }) {
  return (
    <label className="grid gap-1 text-sm font-bold">
      Opacity {Math.round(value * 100)}%
      <input type="range" min={min} max={100} step={5} value={Math.round(value * 100)} className="min-h-11 w-full accent-[var(--color-primary)]" onChange={(event) => onChange(Number(event.currentTarget.value) / 100)} onPointerUp={onEnd} onKeyUp={onEnd} onBlur={onEnd} />
    </label>
  );
}

export type InkStyle = { color: string; width: number; opacity: number };
const SHAPES = [["pen", PenTool], ["line", Minus], ["arrow", MoveUpRight], ["rectangle", Square], ["circle", Circle]] as const;

export function InkSettings({ style, shape, onShape, onChange, onEnd }: { style: InkStyle; shape?: InkShape; onShape?: (shape: InkShape) => void; onChange: (patch: Partial<InkStyle>) => void; onEnd?: () => void }) {
  return (
    <>
      {onShape ? (
        <div role="group" aria-label="What to draw" className="flex flex-wrap gap-1.5">
          {SHAPES.map(([id, Icon]) => <button key={id} type="button" aria-pressed={shape === id} aria-label={id === "pen" ? "Pen" : INK_NAMES[id]} title={id === "pen" ? "Pen" : INK_NAMES[id]} className={`${editorButton} ${pressed}`} onClick={() => onShape(id)}><Icon aria-hidden className="size-4" /></button>)}
        </div>
      ) : null}
      <Swatches label="Line colour" colors={TEXT_COLORS} value={style.color} onChange={(color) => onChange({ color })} />
      <label className="grid gap-1 text-sm font-bold">Line thickness
        <select className={editorInput} value={style.width} onChange={(event) => onChange({ width: Number(event.currentTarget.value) })}>
          {[[1, "Thin"], [2, "Normal"], [4, "Thick"], [8, "Very thick"], [16, "Marker"]].map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
      <OpacityField value={style.opacity} onChange={(opacity) => onChange({ opacity })} onEnd={onEnd} />
    </>
  );
}

export function TextSettings({ style, compact, textareaRef, onChange, onDone, onCancel }: {
  style: TextStyle;
  /** Fits the main controls into a phone sheet without hiding the page. */
  compact?: boolean;
  textareaRef: Ref<HTMLTextAreaElement>;
  onChange: (patch: Partial<TextStyle>) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  const hint = <p className={editorHint}>This adds new text on top of the page. It does not change the text already in the PDF.</p>;
  return (
    <>
      <label className="grid gap-1 text-sm font-bold">
        <span className={compact ? "sr-only" : ""}>Text</span>
        <textarea ref={textareaRef} className={`${editorInput} ${compact ? "min-h-16" : "min-h-20"} resize-y py-2 font-normal`} rows={compact ? 2 : 3} dir="auto" maxLength={1000} value={style.text}
          onChange={(event) => onChange({ text: event.currentTarget.value })} />
      </label>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="grid gap-1 text-sm font-bold">
          <span className={compact ? "sr-only" : ""}>Size</span>
          <select className={editorInput} value={style.fontSize} onChange={(event) => onChange({ fontSize: Number(event.currentTarget.value) })}>
            {[...new Set([8, 10, 12, 14, 18, 24, 32, 48, 64, style.fontSize])].sort((a, b) => a - b).map((size) => <option key={size} value={size}>{size} pt</option>)}
          </select>
        </label>
        <div role="group" aria-label="Alignment" className="flex gap-1">
          {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([align, Icon]) => (
            <button key={align} type="button" aria-label={`Align ${align}`} title={`Align ${align}`} aria-pressed={style.align === align} className={`${editorButton} ${pressed}`} onClick={() => onChange({ align })}>
              <Icon aria-hidden className="size-4" />
            </button>
          ))}
        </div>
      </div>
      <Swatches label="Text colour" inline={compact} colors={TEXT_COLORS} value={style.color} onChange={(color) => onChange({ color })} />
      {!compact && hint}
      <div className="sticky -bottom-2 z-10 -mx-1 grid grid-cols-2 gap-2 bg-[var(--color-surface-base)] px-1 py-2">
        <button type="button" className={editorButton} onClick={onCancel}>Cancel changes</button>
        <button type="button" className={editorPrimary} onClick={onDone}>Apply text</button>
      </div>
      {compact && hint}
    </>
  );
}

/** Actions shared by every kind of mark. Move and size stay folded away. */
export function MarkActions({ mark, onMove, onResize, onStretch, onDuplicate, onRemove }: {
  mark: PageMark;
  onMove: (offset: Point) => void;
  onResize: (scale: number) => void;
  onStretch: (width: number, height: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const arrow = (label: string, icon: ReactNode, offset: Point) => (
    <button type="button" aria-label={`Move ${label}`} title={`Move ${label}`} className={editorButton} onClick={() => onMove(offset)}>{icon}</button>
  );
  return (
    <div className="grid gap-2 border-t border-[var(--color-border-default)] pt-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={editorButton} aria-disabled={isEmptyText(mark)} onClick={onDuplicate}><Copy aria-hidden className="size-4" /> Duplicate</button>
        <button type="button" className={editorDanger} onClick={onRemove}><Trash2 aria-hidden className="size-4" /> Remove</button>
      </div>
      <button type="button" aria-expanded={open} className={editorButton} onClick={() => setOpen(!open)}>Position and size {open ? "▴" : "▾"}</button>
      {open && (
        <div className="grid grid-cols-1 gap-2">
          <div className="grid grid-cols-4 gap-2">
            {arrow("left", <ArrowLeft aria-hidden className="size-4" />, { x: -STEP, y: 0 })}
            {arrow("up", <ArrowUp aria-hidden className="size-4" />, { x: 0, y: -STEP })}
            {arrow("down", <ArrowDown aria-hidden className="size-4" />, { x: 0, y: STEP })}
            {arrow("right", <ArrowRight aria-hidden className="size-4" />, { x: STEP, y: 0 })}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={editorButton} onClick={() => onResize(0.85)}><Minus aria-hidden className="size-4" /> Smaller</button>
            <button type="button" className={editorButton} onClick={() => onResize(1.15)}><Plus aria-hidden className="size-4" /> Larger</button>
            {mark.kind !== "text" && (
              <>
                <button type="button" className={editorButton} onClick={() => onStretch(-0.02, 0)}>Narrower</button>
                <button type="button" className={editorButton} onClick={() => onStretch(0.02, 0)}>Wider</button>
                <button type="button" className={editorButton} onClick={() => onStretch(0, -0.005)}>Shorter</button>
                <button type="button" className={editorButton} onClick={() => onStretch(0, 0.005)}>Taller</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const ICONS = { highlight: Highlighter, text: Type, signature: PenLine, image: ImageIcon, ink: PenTool };

export function MarkList({ marks, selectedId, onSelect, onDuplicate, onRemove }: {
  marks: PageMark[];
  selectedId: string;
  onSelect: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  if (!marks.length) return <p className={editorHint}>Nothing added to this page yet.</p>;
  return (
    <ol className="grid grid-cols-1 gap-1">
      {marks.map((mark, index) => {
        const Icon = ICONS[mark.kind];
        const name = `${index + 1}. ${markName(mark)}`;
        return (
          <li key={mark.id} className="flex gap-1">
            <button type="button" aria-pressed={mark.id === selectedId} className={`${editorButton} ${pressed} min-w-0 flex-1 justify-start`} onClick={() => onSelect(mark.id)}>
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className="min-w-0 truncate" dir="auto">{name}</span>
            </button>
            <button type="button" aria-label={`Duplicate ${name}`} title="Duplicate" className={editorButton} onClick={() => onDuplicate(mark.id)}><Copy aria-hidden className="size-4" /></button>
            <button type="button" aria-label={`Remove ${name}`} title="Remove" className={editorButton} onClick={() => onRemove(mark.id)}><Trash2 aria-hidden className="size-4" /></button>
          </li>
        );
      })}
    </ol>
  );
}
