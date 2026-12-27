import type { PDFDict, PDFDocument, PDFObject } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadEditablePdf, pdfBlob } from "@/features/pdf/editPdf";
import { PdfError } from "@/features/pdf/pdfFile";
import { safeFileName } from "@/features/tools/export/fileNames";

export type Attachment = { id: string; name: string; description: string; bytes: Uint8Array };
export const MAX_ATTACHMENTS_BYTES = 100 * 1024 * 1024;

/** File types that can run code when opened. People are warned before they download one. */
const RISKY = /\.(exe|msi|com|scr|bat|cmd|ps1|vbs|js|jse|wsf|jar|app|dmg|pkg|sh|lnk|hta|iso|docm|xlsm|pptm|html?|svg)$/i;
export const isRisky = (name: string) => RISKY.test(name.trim());

/** Only a file name: no folders, and nothing a computer treats specially. */
export function attachmentName(name: string, index: number) {
  const last = name.replace(/\\/g, "/").split("/").at(-1) ?? "";
  const dot = last.lastIndexOf(".");
  const ending = dot > 0 ? last.slice(dot + 1).replace(/[^a-z0-9]/gi, "").slice(0, 10) : "";
  const base = safeFileName(dot > 0 ? last.slice(0, dot) : last, `attachment-${index + 1}`).slice(0, 80);
  return ending ? `${base}.${ending}` : base;
}

/** Attachments of the whole document. pdf.js unpacks them; nothing is opened. */
export async function readAttachments(document: PDFDocumentProxy): Promise<Attachment[]> {
  const found = await document.getAttachments();
  const files: Attachment[] = [];
  let total = 0;
  for (const [id, { filename, rawFilename, description }] of found ?? []) {
    const content = await document.getAttachmentContent(id) as Uint8Array | { content?: Uint8Array } | null;
    const bytes = content instanceof Uint8Array ? content : content?.content;
    if (!bytes) continue;
    total += bytes.length;
    if (total > MAX_ATTACHMENTS_BYTES) throw new PdfError("attachments-too-large");
    files.push({ id, name: filename || rawFilename || id, description: description ?? "", bytes });
  }
  return files;
}

type Pdflib = typeof import("pdf-lib");
type Named = { name: PDFObject; key: string; file: PDFObject };

function walkNames({ PDFArray, PDFDict, PDFHexString, PDFName, PDFString }: Pdflib, node: PDFObject | undefined, out: Named[], depth = 0) {
  if (!(node instanceof PDFDict) || depth > 20) return;
  const names = node.lookup(PDFName.of("Names"));
  if (names instanceof PDFArray) {
    for (let at = 0; at + 1 < names.size(); at += 2) {
      const name = names.lookup(at);
      if (name && (name instanceof PDFString || name instanceof PDFHexString)) out.push({ name, key: name.decodeText(), file: names.get(at + 1) });
    }
  }
  const kids = node.lookup(PDFName.of("Kids"));
  if (kids instanceof PDFArray) for (let at = 0; at < kids.size(); at += 1) walkNames({ PDFArray, PDFDict, PDFHexString, PDFName, PDFString } as Pdflib, kids.lookup(at), out, depth + 1);
}

/** Deletes the stored file as well as the entry that points to it. */
function erase({ PDFDict, PDFName, PDFRef }: Pdflib, pdf: PDFDocument, file: PDFObject) {
  const spec = pdf.context.lookup(file);
  if (spec instanceof PDFDict) {
    const holder = spec.lookup(PDFName.of("EF"));
    if (holder instanceof PDFDict) for (const [, ref] of (holder as PDFDict).entries()) if (ref instanceof PDFRef) pdf.context.delete(ref);
  }
  if (file instanceof PDFRef) pdf.context.delete(file);
}

/** `keep` holds the ids from `readAttachments`. */
export async function changeAttachments(bytes: ArrayBuffer | Uint8Array, keep: Set<string>, add: Array<{ name: string; bytes: Uint8Array; type: string }>) {
  const [lib, pdf] = await Promise.all([import("pdf-lib"), loadEditablePdf(bytes)]);
  const { PDFArray, PDFDict, PDFHexString, PDFName, PDFRef } = lib;
  const names = pdf.catalog.lookup(PDFName.of("Names"));
  const listed: Named[] = [];
  if (names instanceof PDFDict) walkNames(lib, names.lookup(PDFName.of("EmbeddedFiles")), listed);
  const kept = listed.filter(({ key }) => keep.has(key));
  const gone = listed.filter(({ key }) => !keep.has(key));
  if (gone.length) {
    const refs = new Set<PDFObject>(gone.map(({ file }) => file).filter((file) => file instanceof PDFRef));
    const related = pdf.catalog.lookup(PDFName.of("AF"));
    if (related instanceof PDFArray) {
      const rest = related.asArray().filter((item) => !refs.has(item as PDFObject));
      if (rest.length) pdf.catalog.set(PDFName.of("AF"), pdf.context.obj(rest));
      else pdf.catalog.delete(PDFName.of("AF"));
    }
    for (const { file } of gone) erase(lib, pdf, file);
  }
  // Written here because pdf-lib damages the file when a name has certain Arabic letters.
  const fresh = add.map(({ name, bytes: content, type }): Named => {
    const label = PDFHexString.fromText(name);
    const stream = pdf.context.register(pdf.context.flateStream(content, { Type: "EmbeddedFile", Subtype: PDFName.of(type || "application/octet-stream"), Params: { Size: content.length } }));
    return { name: label, key: name, file: pdf.context.register(pdf.context.obj({ Type: "Filespec", F: label, UF: label, EF: { F: stream } })) };
  });
  const all = [...kept, ...fresh].sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const holder = names instanceof PDFDict ? names : pdf.context.obj({}) as PDFDict;
  if (all.length) holder.set(PDFName.of("EmbeddedFiles"), pdf.context.obj({ Names: all.flatMap(({ name, file }) => [name, file]) }));
  else holder.delete(PDFName.of("EmbeddedFiles"));
  if (!(names instanceof PDFDict) && all.length) pdf.catalog.set(PDFName.of("Names"), holder);
  return pdfBlob(pdf);
}
