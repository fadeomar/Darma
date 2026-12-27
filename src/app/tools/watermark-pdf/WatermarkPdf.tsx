"use client";

import { useEffect, useRef, useState } from "react";
import { Button, InlineError, Input, Select } from "@/components/ui";
import { PageStage } from "@/features/pdf/page/PageStage";
import { loadTextFonts } from "@/features/pdf/textFonts";
import { PageRange, readPages } from "@/features/pdf/ui/PageRange";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Choices, count, Labelled, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { addImageWatermark, addWatermark, imagePlaces, readWatermarkImage, watermarkProblems, type ImagePlace, type WatermarkOptions } from "./addWatermark";

type Picture = { name: string; blob: Blob; url: string; aspect: number };
const PLACES: Array<[ImagePlace, string]> = [["center", "In the middle"], ["tile", "Repeated over the page"], ["top-left", "Top left"], ["top-right", "Top right"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"]];

export default function WatermarkPdf() {
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"text" | "image">("text");
  const [options, setOptions] = useState<WatermarkOptions>({ text: "", angle: "diagonal", color: "#6b7280", opacity: 0.25 });
  const [picture, setPicture] = useState<Picture | null>(null);
  const [look, setLook] = useState<{ share: number; place: ImagePlace; turn: number }>({ share: 0.4, place: "center", turn: 0 });
  const [problem, setProblem] = useState("");
  const [page, setPage] = useState(1);
  const [range, setRange] = useState("");
  const set = (change: Partial<WatermarkOptions>) => setOptions((current) => ({ ...current, ...change }));
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  async function choose(file: File) {
    setProblem("");
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error("large");
      const blob = await readWatermarkImage(file);
      const bitmap = await createImageBitmap(blob);
      setPicture({ name: file.name, blob, url: URL.createObjectURL(blob), aspect: bitmap.width / bitmap.height });
      bitmap.close();
    } catch { setProblem("Your browser could not open this image. Choose a JPG or PNG up to 20 MB."); }
  }

  return (
    <PdfToolForm
      action="Add watermark"
      keepOpen
      prepare={loadTextFonts}
      onOpen={() => { setPage(1); setRange(""); }}
      run={async ({ file, base, pageCount, signal, onProgress }) => {
        const done = (blob: Blob, pages: number[]) => ({ files: [{ name: `${base}-watermark.pdf`, blob }], title: "Your PDF is ready", summary: `The watermark is on ${count(pages.length, "page")}.` });
        if (kind === "image") {
          if (!picture) throw new SettingError("Choose an image for the watermark.", "watermark-image");
          const pages = readPages(range, pageCount, "watermark-pages");
          return done(await addImageWatermark(await file.arrayBuffer(), pages, { png: await picture.blob.arrayBuffer(), opacity: options.opacity, ...look }, signal, onProgress), pages);
        }
        const text = options.text.trim();
        if (!text) throw new SettingError("Enter the words to show, such as Draft.", "watermark-text");
        const pages = readPages(range, pageCount, "watermark-pages");
        const problems = await watermarkProblems(text);
        if (problems.length) throw new SettingError(`We cannot write ${problems.slice(0, 5).join(" ")} Try other characters.`, "watermark-text");
        return done(await addWatermark(await file.arrayBuffer(), pages, { ...options, text }, signal, onProgress), pages);
      }}
    >
      {({ document, pageCount, settingError, changed }) => {
        const strength = (
          <Labelled id="watermark-strength" label="Strength">
            <Select id="watermark-strength" value={options.opacity} onChange={(event) => set({ opacity: Number(event.target.value) })}>
              <option value={0.12}>Light</option><option value={0.25}>Medium</option><option value={0.5}>Strong</option>{kind === "image" ? <option value={1}>Solid</option> : null}
            </Select>
          </Labelled>
        );
        return (
          <div className="space-y-5">
            <Choices legend="Watermark" name="watermark-kind" value={kind} onChange={(value) => { setKind(value); if (value === "text" && options.opacity === 1) set({ opacity: 0.25 }); }} options={[{ value: "text", title: "Words", help: "Such as Draft or Confidential." }, { value: "image", title: "A picture", help: "Such as a logo. See-through parts stay see-through." }]} />
            {kind === "text" ? (
              <div className={settingsGrid}>
                <Labelled id="watermark-text" label="Watermark text" help="English, Arabic or both.">
                  <Input id="watermark-text" dir="auto" maxLength={60} autoComplete="off" value={options.text} aria-describedby="watermark-text-help watermark-error" aria-invalid={settingError?.field === "watermark-text"} onChange={(event) => set({ text: event.target.value })} />
                  <InlineError id="watermark-error">{settingError?.field === "watermark-text" ? settingError.message : undefined}</InlineError>
                </Labelled>
                <PageRange id="watermark-pages" value={range} error={settingError} onChange={setRange} />
                <Choices legend="Direction" name="watermark-angle" value={options.angle} options={[{ value: "diagonal", title: "Corner to corner" }, { value: "straight", title: "Straight across" }]} onChange={(angle) => set({ angle })} />
                <div className="space-y-5">
                  <Labelled id="watermark-color" label="Colour">
                    <Select id="watermark-color" value={options.color} onChange={(event) => set({ color: event.target.value })}>
                      <option value="#6b7280">Grey</option><option value="#b3261e">Red</option><option value="#14469c">Blue</option><option value="#121826">Black</option>
                    </Select>
                  </Labelled>
                  {strength}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <input ref={input} type="file" accept="image/*" className="hidden" data-watermark-input onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void choose(file); changed(); }} />
                    <Button id="watermark-image" variant="secondary" onClick={() => input.current?.click()}>{picture ? "Choose another image" : "Choose an image"}</Button>
                    {picture ? <p className={`${secondaryText} break-words`}><bdi>{picture.name}</bdi></p> : null}
                    <InlineError>{settingError?.field === "watermark-image" ? settingError.message : problem}</InlineError>
                  </div>
                  <Labelled id="watermark-place" label="Place"><Select id="watermark-place" value={look.place} onChange={(event) => setLook({ ...look, place: event.target.value as ImagePlace })}>{PLACES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</Select></Labelled>
                  <Labelled id="watermark-size" label="Size"><Select id="watermark-size" value={look.share} onChange={(event) => setLook({ ...look, share: Number(event.target.value) })}><option value={0.15}>Small</option><option value={0.25}>Medium</option><option value={0.4}>Large</option><option value={0.8}>Very large</option></Select></Labelled>
                  <Labelled id="watermark-turn" label="Turn"><Select id="watermark-turn" value={look.turn} onChange={(event) => setLook({ ...look, turn: Number(event.target.value) })}><option value={0}>Straight</option><option value={45}>45 degrees left</option><option value={-45}>45 degrees right</option><option value={90}>90 degrees left</option><option value={-90}>90 degrees right</option></Select></Labelled>
                  {strength}
                  <PageRange id="watermark-pages" value={range} error={settingError} onChange={setRange} />
                </div>
                <PageStage document={document} page={page} pageCount={pageCount} onPage={setPage}>
                  {(view) => {
                    if (!picture) return null;
                    const scale = Math.min(view.width * look.share / picture.aspect, view.height * look.share);
                    const [width, height] = [scale * picture.aspect, scale];
                    return <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">{imagePlaces(view, width, height, look.turn, look.place).map(({ x, y }, at) => (
                      // eslint-disable-next-line @next/next/no-img-element -- the person's own picture
                      <img key={at} src={picture.url} alt="" className="absolute max-w-none" style={{ width: `${width / view.width * 100}%`, height: `${height / view.height * 100}%`, left: `${(x - width / 2) / view.width * 100}%`, top: `${(view.height - y - height / 2) / view.height * 100}%`, opacity: options.opacity, transform: `rotate(${-look.turn}deg)` }} />
                    ))}</div>;
                  }}
                </PageStage>
              </div>
            )}
          </div>
        );
      }}
    </PdfToolForm>
  );
}
