"use client";

import { useState } from "react";
import { Select } from "@/components/ui";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { Check, Choices, count, Labelled, labelText, settingsGrid } from "@/features/pdf/ui/parts";
import { arrangePages, type SheetLayout, type SheetOptions } from "./arrangePages";

const LAYOUTS: ReadonlyArray<{ value: SheetLayout; title: string; help?: string }> = [
  { value: "2", title: "2 pages on each side" },
  { value: "4", title: "4 pages on each side" },
  { value: "9", title: "9 pages on each side" },
  { value: "booklet", title: "Booklet", help: "Pages in the order you need to print, fold and staple." },
  { value: "contact", title: "Contact sheet", help: "Small pictures of the pages you choose, with their numbers." },
];

export default function PdfNUp() {
  const [options, setOptions] = useState<SheetOptions>({ layout: "2", paper: "a4", rightToLeft: false, border: false });
  const [contact, setContact] = useState({ columns: 4, rows: 5, gap: 12, labels: true });
  const [range, setRange] = useState("");
  const set = (change: Partial<SheetOptions>) => setOptions((current) => ({ ...current, ...change }));
  return (
    <PdfToolForm
      action="Arrange pages"
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        const pages = options.layout === "contact" ? readPages(range, pageCount, "sheet-pages") : undefined;
        const { blob, sheets } = await arrangePages(await file.arrayBuffer(), { ...options, contact: { ...contact, pages } }, signal, onProgress);
        const booklet = options.layout === "booklet";
        return {
          files: [{ name: `${base}-${booklet ? "booklet" : options.layout === "contact" ? "contact-sheet" : `${options.layout}-per-side`}.pdf`, blob }],
          title: "Your PDF is ready",
          summary: booklet ? `Print on both sides and flip on the short edge. It needs ${count(sheets / 2, "sheet")} of paper. Test a few pages first.` : `It has ${count(sheets, "page")} to print.`,
        };
      }}
    >
      {({ settingError }) => (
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
            {options.layout === "contact" ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Labelled id="sheet-columns" label="Across"><Select id="sheet-columns" value={contact.columns} onChange={(event) => setContact({ ...contact, columns: Number(event.target.value) })}>{[2, 3, 4, 5, 6, 8].map((value) => <option key={value}>{value}</option>)}</Select></Labelled>
                  <Labelled id="sheet-rows" label="Down"><Select id="sheet-rows" value={contact.rows} onChange={(event) => setContact({ ...contact, rows: Number(event.target.value) })}>{[2, 3, 4, 5, 6, 8].map((value) => <option key={value}>{value}</option>)}</Select></Labelled>
                </div>
                <Labelled id="sheet-gap" label="Space between pages"><Select id="sheet-gap" value={contact.gap} onChange={(event) => setContact({ ...contact, gap: Number(event.target.value) })}><option value={4}>Small</option><option value={12}>Normal</option><option value={24}>Large</option></Select></Labelled>
                <PageRange id="sheet-pages" value={range} error={settingError} onChange={setRange} />
                <Check checked={contact.labels} onChange={(labels) => setContact({ ...contact, labels })}>Write the page number under each page</Check>
              </>
            ) : null}
          </div>
        </div>
      )}
    </PdfToolForm>
  );
}
