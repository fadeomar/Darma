"use client";

import { useState } from "react";
import { Select } from "@/components/ui";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, Labelled, labelText, settingsGrid } from "@/features/pdf/ui/parts";
import { arrangePages, type SheetLayout, type SheetOptions } from "./arrangePages";

const LAYOUTS: ReadonlyArray<{ value: SheetLayout; title: string; help?: string }> = [
  { value: "2", title: "2 pages on each side" },
  { value: "4", title: "4 pages on each side" },
  { value: "9", title: "9 pages on each side" },
  { value: "booklet", title: "Booklet", help: "Pages in the order you need to print, fold and staple." },
];

export default function PdfNUp() {
  const [options, setOptions] = useState<SheetOptions>({ layout: "2", paper: "a4", rightToLeft: false, border: false });
  const set = (change: Partial<SheetOptions>) => setOptions((current) => ({ ...current, ...change }));
  return (
    <PdfToolForm
      action="Arrange pages"
      run={async ({ file, base, signal, onProgress }) => {
        const { blob, sheets } = await arrangePages(await file.arrayBuffer(), options, signal, onProgress);
        const booklet = options.layout === "booklet";
        return {
          files: [{ name: `${base}-${booklet ? "booklet" : `${options.layout}-per-side`}.pdf`, blob }],
          title: "Your PDF is ready",
          summary: booklet ? `Print on both sides and flip on the short edge. It needs ${count(sheets / 2, "sheet")} of paper. Test a few pages first.` : `It has ${count(sheets, "page")} to print.`,
        };
      }}
    >
      {() => (
        <div className={settingsGrid}>
          <Choices legend="Layout" name="sheet-layout" value={options.layout} options={LAYOUTS} onChange={(layout) => set({ layout })} />
          <div className="space-y-5">
            <Choices legend="Reading direction" name="sheet-direction" value={options.rightToLeft ? "rtl" : "ltr"} options={[{ value: "ltr", title: "Left to right", help: "For English and similar documents." }, { value: "rtl", title: "Right to left", help: "For Arabic and similar documents." }]} onChange={(value) => set({ rightToLeft: value === "rtl" })} />
            <Labelled id="sheet-paper" label="Paper">
              <Select id="sheet-paper" value={options.paper} onChange={(event) => set({ paper: event.target.value as SheetOptions["paper"] })}>
                <option value="a4">A4</option><option value="letter">US Letter</option>
              </Select>
            </Labelled>
            <label className={`${labelText} flex min-h-11 items-center gap-2.5`}>
              <input type="checkbox" checked={options.border} onChange={(event) => set({ border: event.target.checked })} className="size-5 accent-[var(--color-primary)]" />
              Draw a line around each page
            </label>
          </div>
        </div>
      )}
    </PdfToolForm>
  );
}
