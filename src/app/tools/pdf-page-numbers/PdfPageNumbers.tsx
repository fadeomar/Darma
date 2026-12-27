"use client";

import { useState } from "react";
import { InlineError, Input, Select } from "@/components/ui";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Choices, Labelled, labelText, settingsGrid } from "@/features/pdf/ui/parts";
import { addPageNumbers, type NumberOptions } from "./addPageNumbers";

const PLACES: Array<[NumberOptions["place"], string]> = [
  ["bottom-center", "Bottom centre"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"],
  ["top-center", "Top centre"], ["top-left", "Top left"], ["top-right", "Top right"],
];

export default function PdfPageNumbers() {
  const [options, setOptions] = useState<Omit<NumberOptions, "start">>({ place: "bottom-center", style: "number", digits: "western", skipFirst: false, size: 12 });
  const [start, setStart] = useState("1");
  const set = (change: Partial<NumberOptions>) => setOptions((current) => ({ ...current, ...change }));
  return (
    <PdfToolForm
      action="Add page numbers"
      prepare={loadTextFonts}
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        if (!/^\d{1,5}$/.test(start.trim())) throw new SettingError("Enter a whole number, such as 1.", "number-start");
        if (options.skipFirst && pageCount === 1) throw new SettingError("This PDF has only one page. Turn off the first page setting.", "number-skip");
        const blob = await addPageNumbers(await file.arrayBuffer(), { ...options, start: Number(start) }, signal, onProgress);
        return { files: [{ name: `${base}-numbered.pdf`, blob }], title: "Your numbered PDF is ready", summary: options.skipFirst ? "The first page has no number." : "Every page has a number." };
      }}
    >
      {({ settingError }) => (
        <div className={settingsGrid}>
          <Labelled id="number-place" label="Position">
            <Select id="number-place" value={options.place} onChange={(event) => set({ place: event.target.value as NumberOptions["place"] })}>
              {PLACES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Labelled>
          <Labelled id="number-start" label="First number">
            <Input id="number-start" inputMode="numeric" autoComplete="off" value={start} aria-invalid={settingError?.field === "number-start"} aria-describedby="number-error" onChange={(event) => setStart(event.target.value)} />
          </Labelled>
          <Choices legend="Style" name="number-style" value={options.style} options={[{ value: "number", title: "Number only", help: "For example 3" }, { value: "of-total", title: "Number and last number", help: "For example 3 / 12" }]} onChange={(style) => set({ style })} />
          <Choices legend="Digits" name="number-digits" value={options.digits} options={[{ value: "western", title: "1, 2, 3" }, { value: "arabic", title: "١، ٢، ٣" }]} onChange={(digits) => set({ digits })} />
          <Labelled id="number-size" label="Text size">
            <Select id="number-size" value={options.size} onChange={(event) => set({ size: Number(event.target.value) })}>
              <option value={9}>Small</option><option value={12}>Medium</option><option value={16}>Large</option>
            </Select>
          </Labelled>
          <label className={`${labelText} flex min-h-11 items-center gap-2.5 self-end`}>
            <input id="number-skip" type="checkbox" checked={options.skipFirst} aria-describedby="number-error" onChange={(event) => set({ skipFirst: event.target.checked })} className="size-5 accent-[var(--color-primary)]" />
            Leave the first page without a number
          </label>
          <InlineError id="number-error" className="md:col-span-2">{settingError?.message}</InlineError>
        </div>
      )}
    </PdfToolForm>
  );
}
