"use client";

import { useState } from "react";
import { Button, InlineError, Input, Select } from "@/components/ui";
import { AreaLayer, PageStage } from "@/features/pdf/page/PageStage";
import type { ViewSurface } from "@/features/pdf/page/PageView";
import type { MarkRect } from "@/features/pdf/page/pageMarks";
import { MM } from "@/features/pdf/paper";
import { PageRange, readPages, everyPage } from "@/features/pdf/ui/PageRange";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, Labelled } from "@/features/pdf/ui/parts";
import { cropPages, SMALLEST, type Margins } from "./cropPages";

const NONE: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
const SIDES = [["top", "Top"], ["bottom", "Bottom"], ["left", "Left"], ["right", "Right"]] as const;
const SHAPES = { a4: ["A4 shape", 210 / 297], letter: ["US Letter shape", 8.5 / 11], square: ["Square", 1] } as const;

export default function CropPdf() {
  /** In millimetres, because people measure paper that way. */
  const [margins, setMargins] = useState(NONE);
  const [page, setPage] = useState(1);
  const [apply, setApply] = useState<"all" | "this" | "some">("all");
  const [range, setRange] = useState("");
  const [view, setView] = useState<ViewSurface | null>(null);
  const [selected, setSelected] = useState("keep");
  const points = Object.fromEntries(Object.entries(margins).map(([side, value]) => [side, value * MM])) as Margins;

  function fromRect(rect: MarkRect, { width, height }: { width: number; height: number }) {
    const mm = (value: number) => Math.max(0, Math.round(value / MM * 10) / 10);
    setMargins({ left: mm(rect.x * width), top: mm(rect.y * height), right: mm((1 - rect.x - rect.width) * width), bottom: mm((1 - rect.y - rect.height) * height) });
  }
  function applyShape(ratio: number, changed: () => void) {
    if (!view) return;
    const width = Math.min(view.width, view.height * ratio);
    const height = width / ratio;
    fromRect({ x: (1 - width / view.width) / 2, y: (1 - height / view.height) / 2, width: width / view.width, height: height / view.height }, view);
    changed();
  }

  return (
    <PdfToolForm
      action="Crop pages"
      keepOpen
      onOpen={() => { setMargins(NONE); setPage(1); setRange(""); }}
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        if (Object.values(margins).every((value) => value === 0)) throw new SettingError("Move the edges of the box, or type how much to cut from a side.", "crop-top");
        const pages = apply === "all" ? everyPage(pageCount) : apply === "this" ? [page] : readPages(range, pageCount, "crop-pages");
        const { blob, tooSmall } = await cropPages(await file.arrayBuffer(), pages, () => points, signal, onProgress);
        if (tooSmall.length === pages.length) throw new SettingError("That would leave nothing on the page. Cut less from the sides.", "crop-top");
        return {
          files: [{ name: `${base}-cropped.pdf`, blob }], title: "Your PDF is ready",
          summary: `Cropped ${count(pages.length - tooSmall.length, "page")}.${tooSmall.length ? ` Page ${tooSmall.join(", ")} ${tooSmall.length === 1 ? "is" : "are"} too small for this crop, so ${tooSmall.length === 1 ? "it was" : "they were"} left as before.` : ""} The hidden parts are still in the file.`,
        };
      }}
    >
      {({ document, pageCount, settingError, changed }) => (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <PageStage document={document} page={page} pageCount={pageCount} onPage={setPage} onSurface={setView}>
            {(surface) => {
              const [x, y] = [Math.min(0.99, points.left / surface.width), Math.min(0.99, points.top / surface.height)];
              const rect = { x, y, width: Math.max(0.01, 1 - x - points.right / surface.width), height: Math.max(0.01, 1 - y - points.bottom / surface.height) };
              const shade = "pointer-events-none absolute bg-black/50";
              const percent = (value: number) => `${Math.max(0, value) * 100}%`;
              return (
                <>
                  <span aria-hidden className={shade} style={{ inset: `0 0 auto 0`, height: percent(rect.y) }} />
                  <span aria-hidden className={shade} style={{ inset: `auto 0 0 0`, height: percent(1 - rect.y - rect.height) }} />
                  <span aria-hidden className={shade} style={{ left: 0, top: percent(rect.y), width: percent(rect.x), height: percent(rect.height) }} />
                  <span aria-hidden className={shade} style={{ right: 0, top: percent(rect.y), width: percent(1 - rect.x - rect.width), height: percent(rect.height) }} />
                  <AreaLayer view={surface} mode="none" draftColor="#55b7ff" selectedId={selected} onSelect={setSelected}
                    areas={[{ id: "keep", label: "Part to keep", rect, color: "#55b7ff", opacity: 0.08 }]}
                    onChange={(_, next) => { fromRect(next, surface); changed(); }} />
                </>
              );
            }}
          </PageStage>
          <div className="space-y-5">
            <div role="group" aria-labelledby="crop-sides" className="space-y-2">
              <p id="crop-sides" className="text-sm font-bold text-[var(--color-text-primary)]">Cut from each side, in mm</p>
              <div className="grid grid-cols-2 gap-2">
                {SIDES.map(([side, label]) => (
                  <label key={side} className="grid gap-1 text-sm font-semibold text-[var(--color-text-primary)]">{label}
                    <Input id={`crop-${side}`} type="number" inputMode="decimal" min={0} step={1} value={margins[side]} aria-describedby="crop-error"
                      onChange={(event) => { const value = event.target.valueAsNumber; const room = view ? ((side === "top" || side === "bottom" ? view.height - points[side === "top" ? "bottom" : "top"] : view.width - points[side === "left" ? "right" : "left"]) - SMALLEST) / MM : 1000; setMargins({ ...margins, [side]: Number.isFinite(value) ? Math.max(0, Math.min(Math.floor(room), value)) : 0 }); }} />
                  </label>
                ))}
              </div>
              <InlineError id="crop-error">{settingError?.field === "crop-top" ? settingError.message : undefined}</InlineError>
              <Button size="sm" variant="secondary" onClick={() => { setMargins(NONE); changed(); }}>Reset the crop</Button>
            </div>
            <Labelled id="crop-shape" label="Start from a shape">
              <Select id="crop-shape" value="" onChange={(event) => { const shape = SHAPES[event.target.value as keyof typeof SHAPES]; if (shape) applyShape(shape[1], changed); }}>
                <option value="">Any shape</option>{Object.entries(SHAPES).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}
              </Select>
            </Labelled>
            <Choices legend="Crop" name="crop-apply" value={apply} onChange={(value) => setApply(value)} options={[{ value: "all", title: pageCount === 1 ? "The page" : `All ${pageCount} pages` }, { value: "this", title: `Only page ${page}` }, { value: "some", title: "Choose pages" }]} />
            {apply === "some" ? <PageRange id="crop-pages" value={range} error={settingError} onChange={setRange} /> : null}
          </div>
        </div>
      )}
    </PdfToolForm>
  );
}
