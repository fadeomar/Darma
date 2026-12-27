"use client";

import { useState } from "react";
import { InlineError, Input, Select } from "@/components/ui";
import { parsePageRange } from "@/features/pdf/pageRange";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, Labelled, settingsGrid } from "@/features/pdf/ui/parts";
import { addWatermark, watermarkProblems, type WatermarkOptions } from "./addWatermark";

export default function WatermarkPdf() {
  const [options, setOptions] = useState<WatermarkOptions>({ text: "", angle: "diagonal", color: "#6b7280", opacity: 0.25 });
  const [range, setRange] = useState("");
  const set = (change: Partial<WatermarkOptions>) => setOptions((current) => ({ ...current, ...change }));
  return (
    <PdfToolForm
      action="Add watermark"
      prepare={loadTextFonts}
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        const text = options.text.trim();
        if (!text) throw new SettingError("Enter the words to show, such as Draft.", "watermark-text");
        const pages = range.trim() ? parsePageRange(range, pageCount)?.map((index) => index + 1) : Array.from({ length: pageCount }, (_, index) => index + 1);
        if (!pages) throw new SettingError(`Enter pages from 1 to ${pageCount}, such as 1, 3-5, or leave it empty.`, "watermark-pages");
        const problems = await watermarkProblems(text);
        if (problems.length) throw new SettingError(`We cannot write ${problems.slice(0, 5).join(" ")} Try other characters.`, "watermark-text");
        const blob = await addWatermark(await file.arrayBuffer(), pages, { ...options, text }, signal, onProgress);
        return { files: [{ name: `${base}-watermark.pdf`, blob }], title: "Your PDF is ready", summary: `The watermark is on ${count(pages.length, "page")}.` };
      }}
    >
      {({ settingError }) => (
        <div className={settingsGrid}>
          <Labelled id="watermark-text" label="Watermark text" help="English, Arabic or both.">
            <Input id="watermark-text" dir="auto" maxLength={60} autoComplete="off" value={options.text} aria-describedby="watermark-text-help watermark-error" aria-invalid={settingError?.field === "watermark-text"} onChange={(event) => set({ text: event.target.value })} />
          </Labelled>
          <Labelled id="watermark-pages" label="Pages" help="Leave empty for every page. For example 1, 3-5.">
            <Input id="watermark-pages" dir="ltr" autoComplete="off" value={range} aria-describedby="watermark-pages-help watermark-error" aria-invalid={settingError?.field === "watermark-pages"} onChange={(event) => setRange(event.target.value)} />
          </Labelled>
          <InlineError id="watermark-error" className="md:col-span-2">{settingError?.message}</InlineError>
          <Choices legend="Direction" name="watermark-angle" value={options.angle} options={[{ value: "diagonal", title: "Corner to corner" }, { value: "straight", title: "Straight across" }]} onChange={(angle) => set({ angle })} />
          <div className="space-y-5">
            <Labelled id="watermark-color" label="Colour">
              <Select id="watermark-color" value={options.color} onChange={(event) => set({ color: event.target.value })}>
                <option value="#6b7280">Grey</option><option value="#b3261e">Red</option><option value="#14469c">Blue</option><option value="#121826">Black</option>
              </Select>
            </Labelled>
            <Labelled id="watermark-strength" label="Strength">
              <Select id="watermark-strength" value={options.opacity} onChange={(event) => set({ opacity: Number(event.target.value) })}>
                <option value={0.12}>Light</option><option value={0.25}>Medium</option><option value={0.5}>Strong</option>
              </Select>
            </Labelled>
          </div>
        </div>
      )}
    </PdfToolForm>
  );
}
