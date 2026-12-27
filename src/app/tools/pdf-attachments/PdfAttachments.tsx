"use client";

import { useRef, useState } from "react";
import { Download, Paperclip, Plus } from "lucide-react";
import { Button, InlineError } from "@/components/ui";
import { openPdfInWorker } from "@/features/pdf/openPdf";
import { zipFiles } from "@/features/pdf/output";
import { PdfError } from "@/features/pdf/pdfFile";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { count, formatBytes, labelText, Notice, secondaryText } from "@/features/pdf/ui/parts";
import { attachmentName, changeAttachments, isRisky, MAX_ATTACHMENTS_BYTES, readAttachments, type Attachment } from "./attachments";

/** Always a plain download. The browser is never asked to open what was inside. */
const asFile = ({ name, bytes }: Attachment, index: number) => ({ name: attachmentName(name, index), blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/octet-stream" }) });

export default function PdfAttachments() {
  const input = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Array<{ id: string; file: File }>>([]);
  const [problem, setProblem] = useState("");
  const pending = removed.size + added.length > 0;
  return (
    <PdfToolForm<Attachment[]>
      action="Save PDF with these changes"
      canRun={pending}
      inspect={({ document }) => readAttachments(document)}
      onOpen={() => { setRemoved(new Set()); setAdded([]); setProblem(""); }}
      run={async ({ file, base, signal, document: opened }) => {
        const before = await readAttachments(opened);
        const names = [...before.filter(({ id }) => !removed.has(id)).map(({ name }) => name), ...added.map((item) => item.file.name)];
        const twice = names.find((name, at) => names.indexOf(name) !== at);
        if (twice) throw new SettingError(`Two attachments are named ${twice}. Rename one and add it again.`, "attachment-add");
        const blob = await changeAttachments(await file.arrayBuffer(), new Set(before.filter(({ id }) => !removed.has(id)).map(({ id }) => id)), await Promise.all(added.map(async (item) => ({ name: item.file.name, bytes: new Uint8Array(await item.file.arrayBuffer()), type: item.file.type }))));
        // Read back, so the message below is about the new file and not about the plan.
        const { task, close } = await openPdfInWorker(new Uint8Array(await blob.arrayBuffer()));
        try {
          const after = (await readAttachments(await task.promise)).map(({ name }) => name).sort();
          if (after.join("\n") !== names.map((name) => name).sort().join("\n")) throw new PdfError("broken");
          signal.throwIfAborted();
          return { files: [{ name: `${base}-attachments.pdf`, blob }], title: "Your PDF is ready", summary: `It has ${count(after.length, "attached file")}. We opened the new PDF to check.` };
        } finally { close(); }
      }}
    >
      {({ details, settingError, changed }) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-[var(--color-text-primary)]">{details.length ? `${count(details.length, "attached file")} in this PDF` : "This PDF has no attached files."}</p>
            {details.length > 1 ? <Button size="sm" variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} onClick={() => void zipFiles(details.map(asFile).map((file, at, all) => ({ ...file, name: all.findIndex((other) => other.name === file.name) === at ? file.name : `${at + 1}-${file.name}` }))).then((blob) => downloadBlobFile({ blob, filename: "attachments.zip" }))}>Download all as ZIP</Button> : null}
          </div>
          {details.length ? <Notice>Attached files can be harmful, even in a PDF from someone you know. We never open them. Only open a file you expected.</Notice> : null}
          <ul className="divide-y divide-[var(--color-border-default)] rounded-lg border border-[var(--color-border-default)] empty:hidden">
            {details.map((item, at) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <Paperclip aria-hidden className="size-4 shrink-0" />
                <span className={`min-w-0 flex-1 basis-40 break-words text-sm text-[var(--color-text-primary)] ${removed.has(item.id) ? "line-through" : ""}`}><bdi>{item.name}</bdi> <span className="text-[var(--color-text-secondary)]">{formatBytes(item.bytes.length)}{item.description ? `, ${item.description}` : ""}{removed.has(item.id) ? " (will be removed)" : ""}</span>{isRisky(item.name) ? <strong className="block text-[var(--color-danger-text)]">This type of file can run programs.</strong> : null}</span>
                <Button size="sm" variant="secondary" onClick={() => { const file = asFile(item, at); downloadBlobFile({ blob: file.blob, filename: file.name }); }}>Download<span className="sr-only"> {item.name}</span></Button>
                <Button size="sm" variant="secondary" onClick={() => { const next = new Set(removed); if (!next.delete(item.id)) next.add(item.id); setRemoved(next); changed(); }}>{removed.has(item.id) ? "Keep" : "Remove"}<span className="sr-only"> {item.name}</span></Button>
              </li>
            ))}
            {added.map(({ id, file }) => (
              <li key={id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <Plus aria-hidden className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 basis-40 break-words text-sm text-[var(--color-text-primary)]"><bdi>{file.name}</bdi> <span className="text-[var(--color-text-secondary)]">{formatBytes(file.size)} (will be added)</span></span>
                <Button size="sm" variant="secondary" onClick={() => { setAdded(added.filter((item) => item.id !== id)); changed(); }}>Do not add<span className="sr-only"> {file.name}</span></Button>
              </li>
            ))}
          </ul>
          <input ref={input} type="file" multiple className="hidden" data-attachment-input onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            const total = [...added.map((item) => item.file), ...files].reduce((sum, file) => sum + file.size, 0);
            if (total > MAX_ATTACHMENTS_BYTES / 2) { setProblem("Those files are too large. The limit is 50 MB together."); return; }
            setProblem("");
            setAdded([...added, ...files.map((file) => ({ id: crypto.randomUUID(), file }))]);
            changed();
          }} />
          <Button id="attachment-add" variant="secondary" leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => input.current?.click()}>Attach a file</Button>
          <InlineError>{settingError?.message ?? problem}</InlineError>
          <p className={secondaryText}>This lists files attached to the document. <span className={labelText}>Files pinned to a page as a paper clip comment are not listed.</span></p>
        </div>
      )}
    </PdfToolForm>
  );
}
