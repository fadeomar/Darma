"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button, Select } from "@/components/ui";
import { zipFiles } from "@/features/pdf/output";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { PdfToolForm } from "@/features/pdf/ui/PdfToolForm";
import { count, formatBytes, Labelled, secondaryText } from "@/features/pdf/ui/parts";
import { extractImages, type FoundImage } from "./extractImages";

function ImageGrid({ images, base }: { images: FoundImage[]; base: string }) {
  const [chosen, setChosen] = useState(() => new Set(images.map((image) => image.id)));
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const made = new Map(images.map((image) => [image.id, URL.createObjectURL(image.blob)]));
    setUrls(made);
    return () => { for (const url of made.values()) URL.revokeObjectURL(url); };
  }, [images]);
  const picked = images.filter((image) => chosen.has(image.id));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" disabled={!picked.length} leftIcon={<Download aria-hidden className="size-5" />} onClick={() => void (picked.length === 1 ? Promise.resolve(downloadBlobFile({ blob: picked[0].blob, filename: picked[0].name })) : zipFiles(picked).then((blob) => downloadBlobFile({ blob, filename: `${base}-images.zip` })))}>Download {picked.length === images.length && images.length > 1 ? "all" : count(picked.length, "image")}{picked.length > 1 ? " as ZIP" : ""}</Button>
        <Button variant="secondary" onClick={() => setChosen(new Set(picked.length === images.length ? [] : images.map((image) => image.id)))}>{picked.length === images.length ? "Choose none" : "Choose all"}</Button>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-3">
        {images.map((image, at) => (
          <li key={image.id} className="min-w-0 rounded-lg border border-[var(--color-border-default)] p-2 text-sm text-[var(--color-text-primary)]">
            <label className="block cursor-pointer space-y-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- taken from the person's own file */}
              <img src={urls.get(image.id)} alt="" loading="lazy" className="h-32 w-full rounded bg-[repeating-conic-gradient(#e5e7eb_0_25%,#fff_0_50%)] bg-[length:16px_16px] object-contain" />
              <span className="flex min-h-6 items-center gap-2 font-semibold"><input type="checkbox" checked={chosen.has(image.id)} onChange={(event) => { const next = new Set(chosen); if (event.target.checked) next.add(image.id); else next.delete(image.id); setChosen(next); }} className="size-5 accent-[var(--color-primary)]" />Image {at + 1}</span>
            </label>
            <p className="text-xs leading-5 text-[var(--color-text-secondary)]">Page {image.pages.slice(0, 5).join(", ")}{image.pages.length > 5 ? " and more" : ""}<br />{image.width} by {image.height} pixels, {formatBytes(image.blob.size)}<br />{image.how === "original" ? "Original JPG" : "Saved again as PNG"}</p>
            <Button size="sm" variant="secondary" className="mt-1" onClick={() => downloadBlobFile({ blob: image.blob, filename: image.name })}>Download<span className="sr-only"> image {at + 1}</span></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ExtractPdfImages() {
  const [smallest, setSmallest] = useState(50);
  return (
    <PdfToolForm
      action="Find images"
      run={async ({ file, base, signal, onProgress }) => {
        const { files, failed, small } = await extractImages(await file.arrayBuffer(), smallest, base, signal, onProgress);
        const extra = [failed ? `${count(failed, "image")} used a format we could not read.` : "", small ? `${count(small, "small image")} left out.` : ""].filter(Boolean).join(" ");
        if (!files.length) return { files: [], title: "We found no images to save", summary: extra || "Drawings and charts made of lines are not stored as images. To save how a page looks, use PDF to Images." };
        return { files: [], title: `We found ${count(files.length, "image")}`, summary: `${files.some((image) => image.how === "original") ? "Original JPGs are copied without any change. " : ""}${files.some((image) => image.how === "redrawn") ? "Other kinds are saved as PNG without losing quality. " : ""}${extra}`.trim(), extra: <ImageGrid key={base + files.length} images={files} base={base} /> };
      }}
    >
      {() => (
        <div className="max-w-md">
          <Labelled id="images-smallest" label="Leave out" help="Logos, lines and icons are often stored as very small images.">
            <Select id="images-smallest" value={smallest} aria-describedby="images-smallest-help" onChange={(event) => setSmallest(Number(event.target.value))}><option value={1}>Nothing</option><option value={50}>Images smaller than 50 pixels</option><option value={200}>Images smaller than 200 pixels</option></Select>
          </Labelled>
          <p className={secondaryText}>Photos in a PDF can keep hidden details, such as where they were taken. Original JPGs keep those details too.</p>
        </div>
      )}
    </PdfToolForm>
  );
}
