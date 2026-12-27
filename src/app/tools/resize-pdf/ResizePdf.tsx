"use client";

import { useState } from "react";
import { InlineError, Input, Select } from "@/components/ui";
import type { OpenPdf } from "@/features/pdf/pdfFile";
import { MM, PAPER, sizeInMm, type PaperId } from "@/features/pdf/paper";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, Labelled, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { resizePages, targetSize, type ResizeOptions } from "./resizePages";

type Details = { sizes: Array<{ size: string; pages: number }>; first: { width: number; height: number }; annotations: boolean };

async function inspect({ document, pageCount }: OpenPdf): Promise<Details> {
  const sizes = new Map<string, number>();
  let first = { width: 0, height: 0 };
  let annotations = false;
  for (let number = 1; number <= pageCount; number += 1) {
    const page = await document.getPage(number);
    const { width, height } = page.getViewport({ scale: 1 });
    if (number === 1) first = { width, height };
    if (!annotations) annotations = (await page.getAnnotations()).length > 0;
    const size = sizeInMm(width, height);
    sizes.set(size, (sizes.get(size) ?? 0) + 1);
    page.cleanup();
  }
  return { first, annotations, sizes: [...sizes].map(([size, pages]) => ({ size, pages })) };
}

export default function ResizePdf() {
  const [paper, setPaper] = useState<PaperId | "custom">("a4");
  const [custom, setCustom] = useState({ width: "210", height: "297" });
  const [orientation, setOrientation] = useState<ResizeOptions["orientation"]>("match");
  const [margin, setMargin] = useState(0);
  const [range, setRange] = useState("");

  function readSize() {
    if (paper !== "custom") return PAPER[paper].size;
    const [width, height] = [Number(custom.width), Number(custom.height)];
    // Readers do not have to support pages longer than about 5 metres.
    const wrong = [["resize-width", width], ["resize-height", height]].find(([, value]) => !(Number(value) >= 20 && Number(value) <= 5000));
    if (wrong) throw new SettingError("Enter a width and height from 20 to 5000 mm.", String(wrong[0]));
    return [width * MM, height * MM] as const;
  }

  return (
    <PdfToolForm
      action="Resize pages"
      inspect={inspect}
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        const [width, height] = readSize();
        const pages = readPages(range, pageCount, "resize-pages");
        if (Math.min(width, height) - margin * 2 * MM < 28) throw new SettingError("The margin leaves no room for the page. Choose a smaller margin or a larger page.", "resize-margin");
        const blob = await resizePages(await file.arrayBuffer(), pages, { width, height, orientation, margin: margin * MM }, signal, onProgress);
        return { files: [{ name: `${base}-${paper === "custom" ? "resized" : paper}.pdf`, blob }], title: "Your PDF is ready", summary: `Resized ${count(pages.length, "page")}. The content was scaled to fit and centred.` };
      }}
    >
      {({ details, settingError }) => {
        const size = paper === "custom" ? [Number(custom.width) * MM || 0, Number(custom.height) * MM || 0] : PAPER[paper].size;
        const target = targetSize(details.first, { width: size[0], height: size[1], orientation, margin: 0 });
        return (
          <div className="space-y-5">
            <p className={secondaryText}>Now: {details.sizes.slice(0, 3).map(({ size: name, pages }) => `${name} (${count(pages, "page")})`).join(", ")}{details.sizes.length > 3 ? ` and ${details.sizes.length - 3} more sizes` : ""}. Page 1 will be <strong className="text-[var(--color-text-primary)]">{sizeInMm(target.width, target.height)}</strong>.</p>
            <div className={settingsGrid}>
              <div className="space-y-5">
                <Labelled id="resize-paper" label="New page size">
                  <Select id="resize-paper" value={paper} onChange={(event) => setPaper(event.target.value as PaperId | "custom")}>
                    {Object.entries(PAPER).map(([id, { name, size: [width, height] }]) => <option key={id} value={id}>{name} ({sizeInMm(width, height)})</option>)}
                    <option value="custom">My own size</option>
                  </Select>
                </Labelled>
                {paper === "custom" ? (
                  <div className="grid grid-cols-2 gap-3">
                    {(["width", "height"] as const).map((side) => (
                      <Labelled key={side} id={`resize-${side}`} label={side === "width" ? "Width in mm" : "Height in mm"}>
                        <Input id={`resize-${side}`} inputMode="decimal" value={custom[side]} aria-describedby="resize-error" aria-invalid={settingError?.field === `resize-${side}`} onChange={(event) => setCustom({ ...custom, [side]: event.target.value })} />
                      </Labelled>
                    ))}
                  </div>
                ) : null}
                <Labelled id="resize-margin" label="Extra margin">
                  <Select id="resize-margin" value={margin} aria-describedby="resize-error" onChange={(event) => setMargin(Number(event.target.value))}>
                    <option value={0}>None</option><option value={5}>5 mm</option><option value={10}>10 mm</option><option value={20}>20 mm</option>
                  </Select>
                </Labelled>
                <InlineError id="resize-error">{settingError && settingError.field !== "resize-pages" ? settingError.message : undefined}</InlineError>
              </div>
              <div className="space-y-5">
                <Choices legend="Direction" name="resize-turn" value={orientation} onChange={(value) => setOrientation(value)} options={[{ value: "match", title: "Same as each page" }, { value: "portrait", title: "All upright (portrait)" }, { value: "landscape", title: "All sideways (landscape)" }]} />
                <PageRange id="resize-pages" value={range} error={settingError} onChange={setRange} />
              </div>
            </div>
            {details.annotations ? <p className={secondaryText}>This PDF has links, comments or form fields. They move with the page, but text inside form fields may keep its old size.</p> : null}
          </div>
        );
      }}
    </PdfToolForm>
  );
}
