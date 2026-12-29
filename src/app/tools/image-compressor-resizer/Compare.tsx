import { useState } from "react";
import { Button } from "@/components/ui";
import type { OutputImage, SourceImage } from "./types";

const POSITION = { center: "50% 50%", top: "50% 0%", bottom: "50% 100%", left: "0% 50%", right: "100% 50%" };
export const checkerboard = "bg-[repeating-conic-gradient(var(--color-surface-inset)_0_25%,var(--color-surface-base)_0_50%)] bg-[length:20px_20px]";
/** Keeps the picture usable on phones held sideways, and short enough to see the numbers under it. */
export const previewHeight = "max(220px, min(52vh, 480px))";
const chip = "pointer-events-none absolute top-2 rounded-[var(--radius-sm)] bg-black/75 px-2 py-1 text-xs font-bold text-white";

export function Compare({ source, output }: { source: SourceImage; output: OutputImage }) {
  const [position, setPosition] = useState(50);
  const [side, setSide] = useState(false);
  const image = "absolute inset-0 h-full w-full select-none";
  // Shows the same part of the original as the new picture, so the two line up.
  const lineUp = output.cropped
    ? { objectFit: "cover" as const, objectPosition: POSITION[output.settings.cropFrom] }
    : { objectFit: "fill" as const };

  return (
    <div>
      {side ? (
        <div className="grid grid-cols-2 gap-3">
          {[{ label: "Before", url: source.url }, { label: "After", url: output.url }].map(({ label, url }) => (
            <figure key={label} className="min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`${label}: ${source.name}`} style={{ maxHeight: previewHeight }} className={`mx-auto max-w-full rounded-[var(--radius-md)] object-contain ${checkerboard}`} />
              <figcaption className="mt-1.5 text-center text-sm font-bold text-[var(--color-text-primary)]">{label}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div
          data-compare
          className={`relative mx-auto overflow-hidden rounded-[var(--radius-md)] ${checkerboard}`}
          style={{ aspectRatio: `${output.width} / ${output.height}`, width: `min(100%, calc(${previewHeight} * ${output.width / output.height}))` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={output.url} alt={`New version of ${source.name}`} draggable={false} className={image} style={{ clipPath: `inset(0 0 0 ${position}%)` }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={source.url} alt="" draggable={false} className={image} style={{ ...lineUp, clipPath: `inset(0 ${100 - position}% 0 0)` }} />
          <span className={`${chip} left-2`} aria-hidden>Before</span>
          <span className={`${chip} right-2`} aria-hidden>After</span>
          <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" style={{ left: `${position}%` }}>
            <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-black/60 bg-white text-base font-bold text-black">↔</span>
          </span>
          <input
            type="range" min={0} max={100} step={1} value={position}
            onChange={(event) => setPosition(Number(event.target.value))}
            aria-label={`Compare before and after: ${source.name}`}
            aria-valuetext={`${position}% before, ${100 - position}% after`}
            className="peer absolute inset-0 m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
          />
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[var(--radius-md)] peer-focus-visible:shadow-[inset_0_0_0_3px_var(--color-primary),inset_0_0_0_5px_#fff]" />
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-5 text-[var(--color-text-secondary)]">{side ? "The full original is on the left." : "Drag across the picture to compare. On a keyboard, use the arrow keys."}</p>
        <Button size="sm" variant="outline" onClick={() => setSide(!side)}>{side ? "Use the slider" : "Show side by side"}</Button>
      </div>
    </div>
  );
}
