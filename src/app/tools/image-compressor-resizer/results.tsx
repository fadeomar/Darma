import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Download, Info, Loader2, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Compare } from "./Compare";
import { focusWithin } from "./fields";
import { changePercent, describeChange, formatBytes, formatLabel } from "./formatUtils";
import { sameOutput } from "./settings";
import type { ImageItem, OutputImage, Settings, SourceImage } from "./types";

export type Fix = { label: string; change: Partial<Settings> };
type Note = { tone: "info" | "warning"; text: ReactNode; fixes?: Fix[] };

export function notesFor(source: SourceImage, output: OutputImage, webp: boolean): Note[] {
  const notes: Note[] = [];
  const { limit, type } = output;
  if (limit && !limit.reached) {
    const fixes: Fix[] = [];
    if (!output.settings.allowShrink) fixes.push({ label: "Reduce width and height", change: { allowShrink: true } });
    if (webp && type !== "image/webp") fixes.push({ label: "Try WebP", change: { format: "image/webp" } });
    notes.push({
      tone: "warning",
      text: `We could not get this under ${formatBytes(limit.bytes)}. The smallest we could make it is ${formatBytes(output.size)}.${fixes.length ? "" : " Try a higher limit."}`,
      fixes,
    });
  }
  if (output.size >= source.size && !(limit && !limit.reached)) {
    const canGoLower = type !== "image/png" && !limit && output.settings.quality > 50;
    notes.push({
      tone: "warning",
      text: `${output.size === source.size ? "This file is not smaller than" : "This file is bigger than"} your original, which was already well compressed. You can keep using the original.`,
      fixes: canGoLower ? [{ label: "Try the smallest size", change: { quality: 50 } }] : type === "image/png" && webp ? [{ label: "Try WebP", change: { format: "image/webp" } }] : [],
    });
  }
  if (output.shrunkToFit) notes.push({ tone: "info", text: `Width and height were reduced to ${output.width} × ${output.height} px to reach the limit.` });
  if (output.cropped) notes.push({ tone: "info", text: "The edges were cut off to fit the shape. The picture was not stretched." });
  if (output.stretched) notes.push({ tone: "warning", text: "The picture was stretched, so people and objects may look wrong." });
  if (output.filledBackground) notes.push({ tone: "warning", text: "JPG has no see-through areas, so they were filled with a background colour." });
  if (source.animated) notes.push({ tone: "warning", text: "This was an animation. The new file only has the first frame." });
  if (type !== source.type && output.settings.format === "auto") {
    notes.push({ tone: "info", text: `Saved as ${formatLabel(type)} instead of ${formatLabel(source.type)}, because it makes a smaller file. You can change this in Advanced settings.` });
  }
  return notes;
}

function Notes({ notes, onFix, busy }: { notes: Note[]; onFix: (change: Partial<Settings>) => void; busy: boolean }) {
  if (!notes.length) return null;
  return (
    <ul className="space-y-2">
      {notes.map((note, index) => {
        const Icon = note.tone === "warning" ? AlertTriangle : Info;
        return (
          <li key={index} className={cn("flex gap-2.5 rounded-[var(--radius-md)] border px-3 py-2.5 text-sm leading-6", note.tone === "warning"
            ? "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]"
            : "border-[var(--color-border-default)] bg-[var(--color-surface-base)] text-[var(--color-text-secondary)]")}
          >
            <Icon className="mt-1 h-4 w-4 shrink-0" aria-hidden />
            <div className="min-w-0">
              <p>{note.text}</p>
              {note.fixes?.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {note.fixes.map((fix) => <Button key={fix.label} size="sm" variant="secondary" disabled={busy} onClick={() => onFix(fix.change)}>{fix.label}</Button>)}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Facts({ source, output }: { source: SourceImage; output: OutputImage }) {
  const rows: Array<[string, string, string]> = [
    ["File size", formatBytes(source.size), formatBytes(output.size)],
    ["Width × height", `${source.width} × ${source.height} px`, `${output.width} × ${output.height} px`],
    ["Format", formatLabel(source.type), `${formatLabel(output.type)}${output.quality ? `, ${output.quality}% quality` : ""}`],
    ["Hidden photo details", "May be included", "Not included"],
  ];
  const cell = "px-3 py-2 align-top";
  return (
    <table className="w-full table-fixed border-collapse text-left text-sm text-[var(--color-text-primary)]">
      <caption className="sr-only">Before and after for {source.name}</caption>
      <thead>
        <tr className="border-b border-[var(--color-border-default)]">
          <td className={cell} />
          <th scope="col" className={cell}>Before</th>
          <th scope="col" className={cell}>After</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, before, after]) => (
          <tr key={label} className="border-b border-[var(--color-border-subtle)] last:border-0">
            <th scope="row" className={cn(cell, "font-normal text-[var(--color-text-secondary)]")}>{label}</th>
            <td className={cell}>{before}</td>
            <td className={cn(cell, "font-bold")}>{after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const StaleNote = ({ action }: { action: string }) => (
  <p className="flex gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] px-3 py-2.5 text-sm leading-6 text-[var(--color-info-text)]">
    <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden />
    You changed the settings. Press “{action}” to update this result.
  </p>
);

type Shared = { settings: Settings; action: string; webp: boolean; busy: boolean; onFix: (change: Partial<Settings>) => void; filename: (item: ImageItem) => string };

export function SingleResult({ item, onDownload, ...shared }: Shared & { item: ImageItem & { output: OutputImage }; onDownload: () => void }) {
  const { source, output } = item;
  const smaller = changePercent(source.size, output.size) > 0;
  return (
    <div className="space-y-4">
      {sameOutput(output.settings, shared.settings) ? null : <StaleNote action={shared.action} />}
      <div className={cn("flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border p-4", smaller
        ? "border-[var(--color-success-border)] bg-[var(--color-success-bg)]"
        : "border-[var(--color-border-default)] bg-[var(--color-surface-base)]")}
      >
        <div className="min-w-0">
          <p className="text-2xl font-black tracking-[-0.02em] text-[var(--color-text-primary)] first-letter:uppercase">{describeChange(source.size, output.size)}</p>
          <p className="mt-0.5 text-sm text-[var(--color-text-primary)]">{formatBytes(source.size)} to <strong>{formatBytes(output.size)}</strong></p>
          {output.limit?.reached ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[var(--color-success-text)]"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />Under your limit of {output.limit.bytes / 1000} KB</p>
          ) : null}
        </div>
        <div className="min-w-0">
          <Button size="lg" onClick={onDownload} leftIcon={<Download className="h-5 w-5" aria-hidden />}>Download</Button>
          <p dir="auto" className="mt-1.5 max-w-xs text-xs leading-5 text-[var(--color-text-secondary)] [overflow-wrap:anywhere]">{shared.filename(item)}</p>
        </div>
      </div>
      <Notes notes={notesFor(source, output, shared.webp)} onFix={shared.onFix} busy={shared.busy} />
      <Compare source={source} output={output} />
      <Facts source={source} output={output} />
    </div>
  );
}

const STATUS = {
  ready: { label: "Ready to start", icon: Clock3, tone: "text-[var(--color-text-secondary)]" },
  processing: { label: "Working", icon: Loader2, tone: "text-[var(--color-info-text)]" },
  done: { label: "Done", icon: CheckCircle2, tone: "text-[var(--color-success-text)]" },
  failed: { label: "Did not work", icon: XCircle, tone: "text-[var(--color-danger-text)]" },
};

export function BatchList({ items, selected, onSelect, openId, onOpen, onDownload, onRemove, ...shared }: Shared & {
  items: ImageItem[];
  selected: ReadonlySet<string>;
  onSelect: (id: string, selected: boolean) => void;
  openId: string | null;
  onOpen: (id: string | null) => void;
  onDownload: (item: ImageItem) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const { source, output, status, error } = item;
        const stale = output && status === "done" && !sameOutput(output.settings, shared.settings);
        const { label, icon: Icon, tone } = STATUS[status];
        const open = openId === source.id && Boolean(output);
        const warnings = output ? notesFor(source, output, shared.webp).filter((note) => note.tone === "warning").length : 0;
        return (
          <li key={source.id} data-status={status} className="rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-3">
            <div className="flex gap-3">
              <div className="flex shrink-0 flex-col items-center gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={source.thumbUrl} alt="" className="h-16 w-16 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] object-cover" />
                {output ? (
                  <label className={cn("grid h-11 w-11 cursor-pointer place-items-center rounded-[var(--radius-sm)]", focusWithin)}>
                    <span className="sr-only">Select {source.name}</span>
                    <input type="checkbox" checked={selected.has(source.id)} onChange={(event) => onSelect(source.id, event.target.checked)} className="h-5 w-5 accent-[var(--color-primary)] outline-none" />
                  </label>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p dir="auto" className="line-clamp-2 text-start text-sm font-bold text-[var(--color-text-primary)] [overflow-wrap:anywhere]" title={source.name}>{source.name}</p>
                <p className="mt-0.5 text-sm leading-6 text-[var(--color-text-secondary)]">
                  {formatBytes(source.size)}{output ? <> to <strong className="text-[var(--color-text-primary)]">{formatBytes(output.size)}</strong> ({describeChange(source.size, output.size)})</> : null}
                  <span className="block">{output ? `${output.width} × ${output.height} px, ${formatLabel(output.type)}` : `${source.width} × ${source.height} px, ${formatLabel(source.type)}`}</span>
                </p>
                <p className={cn("mt-1 flex items-center gap-1.5 text-sm font-semibold", tone)}>
                  <Icon className={cn("h-4 w-4 shrink-0", status === "processing" && "motion-safe:animate-spin")} aria-hidden />
                  {stale ? "Done, with earlier settings" : label}{warnings && status === "done" ? `, ${warnings} thing${warnings === 1 ? "" : "s"} to check` : ""}
                </p>
                {error ? <p className="mt-1 text-sm leading-6 text-[var(--color-danger-text)]">{error}</p> : null}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 sm:pl-[76px]">
              {output ? (
                <>
                  <Button className="min-h-11 max-sm:px-2.5" size="sm" variant="secondary" onClick={() => onDownload(item)} disabled={shared.busy} leftIcon={<Download className="h-4 w-4" aria-hidden />}>Download<span className="sr-only"> {source.name}</span></Button>
                  <Button className="min-h-11 max-sm:px-2.5" size="sm" variant="outline" aria-expanded={open} onClick={() => onOpen(open ? null : source.id)}>{open ? "Close" : "Compare"}<span className="sr-only"> {source.name}</span></Button>
                </>
              ) : null}
              <Button className="min-h-11 max-sm:px-2.5" size="sm" variant="ghost" data-remove={source.id} onClick={() => onRemove(source.id)} disabled={shared.busy} leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}>Remove<span className="sr-only"> {source.name}</span></Button>
            </div>
            {open && output ? (
              <div className="mt-3 space-y-4 border-t border-[var(--color-border-subtle)] pt-3">
                <Notes notes={notesFor(source, output, shared.webp)} onFix={shared.onFix} busy={shared.busy} />
                <Compare source={source} output={output} />
                <Facts source={source} output={output} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
