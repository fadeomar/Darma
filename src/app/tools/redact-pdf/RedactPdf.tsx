"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, InlineError } from "@/components/ui";
import { ENGINE_FOLDER } from "@/features/pdf/engineFiles";
import { runInWorker } from "@/features/pdf/engineWorker";
import { openPdfInWorker } from "@/features/pdf/openPdf";
import { AreaFields, AreaLayer, PageStage } from "@/features/pdf/page/PageStage";
import { findFreeRect } from "@/features/pdf/page/pageMarks";
import { untilAborted } from "@/features/pdf/pdfFile";
import { canvasToBlob, releaseCanvas, renderPdfPage } from "@/features/pdf/renderPage";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, Choices, count, labelText, Notice, secondaryText } from "@/features/pdf/ui/parts";
import { RedactFailed, redactPdf, type Area, type RedactEngines, type RedactMethod } from "./engine";

const engines: RedactEngines = {
  removeContent: async (input, areas, signal) => (await runInWorker<{ output: Uint8Array }>(`${ENGINE_FOLDER}/pdfium/worker.js`, { input, areas }, signal, { type: "module" })).output,
  async open(bytes, signal) {
    const { task, close } = await openPdfInWorker(bytes.slice());
    try { return { document: await untilAborted(task.promise, signal), close }; } catch (error) { close(); throw error; }
  },
  async picture(document, page, areas, signal) {
    const { canvas, width, height } = await renderPdfPage(document, page, 200, signal);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#000";
    // One pixel more on each side, so no edge of a letter is left.
    for (const { rect } of areas) context.fillRect(Math.floor(rect.x * width) - 1, Math.floor(rect.y * height) - 1, Math.ceil(rect.width * width) + 2, Math.ceil(rect.height * height) + 2);
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.88);
    releaseCanvas(canvas);
    return new Uint8Array(await blob.arrayBuffer());
  },
};
type Marked = Area & { id: string };

export default function RedactPdf() {
  const [areas, setAreas] = useState<Marked[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState<RedactMethod>("text");
  const [agreed, setAgreed] = useState(false);
  const selected = areas.find((area) => area.id === selectedId);
  const add = (rect: Area["rect"]) => { const id = crypto.randomUUID(); setAreas((list) => [...list, { id, page, rect }]); setSelectedId(id); setAgreed(false); };
  const remove = (id: string) => { setAreas((list) => list.filter((area) => area.id !== id)); setSelectedId(""); };
  const pages = new Set(areas.map((area) => area.page)).size;
  return (
    <PdfToolForm
      action="Remove for good"
      keepOpen
      canRun={areas.length > 0}
      onOpen={() => { setAreas([]); setSelectedId(""); setPage(1); setAgreed(false); }}
      run={async ({ file, base, signal, onProgress }) => {
        if (!agreed) throw new SettingError("Check the marked areas, then tick this box.", "redact-agree");
        try {
          const result = await redactPdf(new Uint8Array(await file.arrayBuffer()), areas, method, engines, signal, onProgress);
          return {
            files: [{ name: `${base}-redacted.pdf`, blob: result.blob }], title: "Your PDF is ready",
            summary: `Removed what was under ${count(areas.length, "area")} on ${count(pages, "page")}, then searched the new file for it.${result.pictures.length ? ` Page ${result.pictures.join(", ")} ${result.pictures.length === 1 ? "is" : "are"} now a picture, so the text there cannot be selected.` : ""}`,
            extra: (
              <div className="space-y-2">
                {result.elsewhere.length ? <Notice>Some of the same words are still visible outside your marked areas, on page {result.elsewhere.join(", ")}. If they are private too, mark them and run this again.</Notice> : null}
                <p className={secondaryText}>Before you share it: open the new file, search for the private words, and look at every page. Bookmarks, links, comments, attachments and hidden details were left out.</p>
              </div>
            ),
          };
        } catch (problem) {
          if (problem instanceof RedactFailed) throw new SettingError("We could not prove that the content is gone, so we did not make a file. Try again with Turn the pages into pictures.", "redact-agree");
          throw problem;
        }
      }}
    >
      {({ document, pageCount, settingError, changed }) => (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-2">
            <p className={secondaryText}>Drag over the words or picture to remove. Go to other pages to mark more.</p>
            <PageStage document={document} page={page} pageCount={pageCount} onPage={(next) => { setPage(next); setSelectedId(""); }}>
              {(view) => (
                <AreaLayer view={view} mode="draw" draftColor="#111111" selectedId={selectedId} onSelect={setSelectedId}
                  areas={areas.filter((area) => area.page === page).map(({ id, rect }) => ({ id, rect, label: "Area to remove", color: "#111111", opacity: 0.55 }))}
                  onDraw={(rect) => { add(rect); changed(); }} onRemove={(id) => { remove(id); changed(); }}
                  onChange={(id, rect) => { setAreas((list) => list.map((area) => area.id === id ? { ...area, rect } : area)); setAgreed(false); changed(); }} />
              )}
            </PageStage>
            <Button size="sm" variant="secondary" leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => { add(findFreeRect({ width: 0.4, height: 0.05 }, areas.filter((area) => area.page === page).map((area) => area.rect), { x: 0.1, y: 0.1 })); changed(); }}>Add an area without drawing</Button>
          </div>
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className={labelText}>Marked areas ({areas.length})</h3>
              {!areas.length ? <p className={secondaryText}>Nothing is marked yet.</p> : (
                <ul className="max-h-48 overflow-y-auto">{areas.map((area, at) => (
                  <li key={area.id} className="flex items-center gap-1">
                    <button type="button" aria-pressed={area.id === selectedId} className="min-h-11 flex-1 rounded-lg px-2 text-left text-sm hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:font-bold" onClick={() => { setPage(area.page); setSelectedId(area.id); }}>Area {at + 1}, page {area.page}</button>
                    <Button size="icon" variant="outline" aria-label={`Remove mark ${at + 1}`} onClick={() => { remove(area.id); changed(); }}><Trash2 aria-hidden className="size-4" /></Button>
                  </li>
                ))}</ul>
              )}
              {selected ? <AreaFields id="redact-area" rect={selected.rect} onChange={(rect) => { setAreas((list) => list.map((area) => area.id === selected.id ? { ...area, rect } : area)); setAgreed(false); }} /> : null}
            </div>
            <Choices legend="How" name="redact-method" value={method} onChange={(value) => setMethod(value)} options={[{ value: "text", title: "Keep other text as text", help: "The rest of the page can still be selected and read aloud." }, { value: "picture", title: "Turn the pages into pictures", help: "The safest choice. People who use a screen reader cannot read those pages." }]} />
            {areas.length ? <Check id="redact-agree" checked={agreed} onChange={setAgreed}>I checked every marked area. This cannot be undone in the new file.</Check> : null}
            <InlineError>{settingError?.message}</InlineError>
          </div>
        </div>
      )}
    </PdfToolForm>
  );
}
