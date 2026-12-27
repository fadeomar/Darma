"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button, InlineError, Input, Select } from "@/components/ui";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { MM, PAPER, sizeInMm, type PaperId } from "@/features/pdf/paper";
import { Choices, count, Labelled, panel, secondaryText, settingsGrid } from "@/features/pdf/ui/parts";
import { cn } from "@/lib/cn";
import { makeBlank, type BlankOptions } from "./makeBlank";

const COLORS = [["#ffffff", "White"], ["#fdf6e3", "Cream"], ["#eef6ff", "Light blue"], ["#eefaf0", "Light green"], ["#fff1f3", "Light pink"], ["#fffbd6", "Light yellow"]] as const;

export default function BlankPdf() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [paper, setPaper] = useState<PaperId | "custom">("a4");
  const [custom, setCustom] = useState({ width: "210", height: "297" });
  const [landscape, setLandscape] = useState(false);
  const [pages, setPages] = useState("1");
  const [pattern, setPattern] = useState<BlankOptions["pattern"]>("blank");
  const [spacing, setSpacing] = useState(8);
  const [color, setColor] = useState<string>("#ffffff");
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; summary: string } | null>(null);
  useEffect(() => { void import("pdf-lib").catch(() => {}); }, []);
  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  async function start() {
    const fail = (field: string, message: string) => { setError({ field, message }); document.getElementById(field)?.focus(); };
    const size = paper === "custom" ? [Number(custom.width), Number(custom.height)] : PAPER[paper].size.map((value) => value / MM);
    if (!(size[0] >= 20 && size[0] <= 5000)) return fail("blank-width", "Enter a width from 20 to 5000 mm.");
    if (!(size[1] >= 20 && size[1] <= 5000)) return fail("blank-height", "Enter a height from 20 to 5000 mm.");
    const total = Number(pages);
    if (!Number.isInteger(total) || total < 1 || total > 300) return fail("blank-pages", "Enter a whole number of pages from 1 to 300.");
    setError(null);
    const [width, height] = paper !== "custom" && landscape ? [size[1] * MM, size[0] * MM] : [size[0] * MM, size[1] * MM];
    try {
      const blob = await makeBlank({ width, height, pages: total, color, pattern, spacing }, new AbortController().signal, () => {});
      setResult({ blob, summary: `${count(total, "page")}, ${sizeInMm(width, height)}.` });
    } catch { setError({ field: "", message: "Something went wrong. Check your connection and try again." }); }
  }

  return (
    <div className="space-y-4">
      <form aria-label="Settings" noValidate className={cn(panel, "space-y-5")} onChange={() => { setResult(null); setError(null); }} onSubmit={(event) => { event.preventDefault(); void start(); }}>
        <div className={settingsGrid}>
          <div className="space-y-5">
            <Labelled id="blank-paper" label="Page size"><Select id="blank-paper" value={paper} onChange={(event) => setPaper(event.target.value as PaperId | "custom")}>{Object.entries(PAPER).map(([id, { name, size: [width, height] }]) => <option key={id} value={id}>{name} ({sizeInMm(width, height)})</option>)}<option value="custom">My own size</option></Select></Labelled>
            {paper === "custom" ? (
              <div className="grid grid-cols-2 gap-3">{(["width", "height"] as const).map((side) => <Labelled key={side} id={`blank-${side}`} label={side === "width" ? "Width in mm" : "Height in mm"}><Input id={`blank-${side}`} inputMode="decimal" value={custom[side]} aria-invalid={error?.field === `blank-${side}`} aria-describedby="blank-error" onChange={(event) => setCustom({ ...custom, [side]: event.target.value })} /></Labelled>)}</div>
            ) : (
              <Labelled id="blank-turn" label="Direction"><Select id="blank-turn" value={landscape ? "wide" : "tall"} onChange={(event) => setLandscape(event.target.value === "wide")}><option value="tall">Upright (portrait)</option><option value="wide">Sideways (landscape)</option></Select></Labelled>
            )}
            <Labelled id="blank-pages" label="Number of pages" help="Up to 300."><Input id="blank-pages" inputMode="numeric" value={pages} aria-invalid={error?.field === "blank-pages"} aria-describedby="blank-pages-help blank-error" onChange={(event) => setPages(event.target.value)} /></Labelled>
            <Labelled id="blank-color" label="Page colour"><Select id="blank-color" value={color} onChange={(event) => setColor(event.target.value)}>{COLORS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</Select></Labelled>
          </div>
          <div className="space-y-5">
            <Choices legend="Pattern" name="blank-pattern" value={pattern} onChange={(value) => setPattern(value)} options={[{ value: "blank", title: "Nothing" }, { value: "lined", title: "Lines for writing" }, { value: "grid", title: "Squares" }, { value: "dots", title: "Dots" }]} />
            {pattern !== "blank" ? <Labelled id="blank-spacing" label="Space between lines"><Select id="blank-spacing" value={spacing} onChange={(event) => setSpacing(Number(event.target.value))}><option value={5}>5 mm</option><option value={7}>7 mm</option><option value={8}>8 mm</option><option value={10}>10 mm</option><option value={15}>15 mm</option></Select></Labelled> : null}
          </div>
        </div>
        <InlineError id="blank-error">{error?.message}</InlineError>
        <Button type="submit" size="lg" variant={result ? "secondary" : "primary"}>Make PDF{result ? " again" : ""}</Button>
      </form>
      {result ? (
        <section aria-labelledby="blank-result" className={cn(panel, "flex flex-wrap items-center justify-between gap-3")}>
          <div><h2 id="blank-result" ref={heading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text-primary)] outline-none">Your PDF is ready</h2><p className={secondaryText}>{result.summary}</p></div>
          <Button size="lg" leftIcon={<Download aria-hidden className="size-5" />} onClick={() => downloadBlobFile({ blob: result.blob, filename: `${pattern === "blank" ? "blank" : pattern}.pdf` })}>Download</Button>
        </section>
      ) : null}
    </div>
  );
}
