# PDF Center: architecture proposal

Date: 26 December 2026. Agreed direction. Sections marked "built" are in PR 1, which is not merged yet.

## 1. Decisions

| Decision | Why | Evidence or assumption |
| --- | --- | --- |
| One small shared core, many thin tools | Merge, split, images and compress all open, check, change and save a PDF | Evidence: PDF Studio code |
| PDF Studio stays the visual workspace for tasks done **on a page** | It already has pages, marks, undo and leave protection | Evidence |
| One-step tasks get their own simple page | Someone who wants a smaller file should not meet an editor | Assumption. Test with people |
| Move code out of PDF Studio only when a second tool needs it | Avoids a risky rewrite of working code | Judgement |
| Heavy work runs in workers that can be ended at once | pdf.js took 6.3 s to stop on a hostile file | Evidence |
| Everything is served from Darma | No outside service learns that someone used a tool | Requirement |
| No AGPL or GPL-only code | Keeps the project's options open | Judgement |

## 2. Can PDF Studio be the workspace for everything?

**Partly.** It suits services where people look at a page and place something.

| Use PDF Studio | Use a simple tool page |
| --- | --- |
| Merge, organise, rotate, delete, extract | Compress, PDF to images, images to PDF |
| Add text, highlight, draw, add images, sign | Split, page numbers, watermark |
| Later: redaction, in a separate mode | Protect, unlock, metadata, OCR, text and Excel export |

Reasons not to put everything in it:

- `PdfPageOrganizer.tsx` and `PageEditor.tsx` are already about 640 and 660 lines.
- It rejects encrypted files, so it cannot host Unlock.
- Redaction must never be confused with a black highlight.

## 3. Structure

```text
src/features/pdf/
  openPdf.ts, pdfFile.ts, renderPage.ts      built: open, checks, errors, draw
  pageRange.ts, useFileDrop.ts, samplePdfs.ts built: moved from PDF Studio
  text/       later, from PDF Studio: fonts, layout, writer
  workers/    later: qpdf, PDFium, OCR
src/app/tools/
  pdf-page-organizer/   PDF Studio. Address unchanged
  pdf-center/           hub page
  pdf-to-images/, compress-pdf/, ...
public/
  fonts/pdf/            exists
  pdfjs/                built: decoders and fonts copied from pdfjs-dist
  licenses/             built: notices
  wasm/pdf/<version>/   engines and language files, with licences
```

Each tool folder holds a page, one component, one function that does the work and its tests.

### What moves, and when

| File | Moves in | Reason |
| --- | --- | --- |
| `pdfPreview.ts` (now `openPdf.ts`), `pageRange.ts`, `useFileDrop.ts`, `samplePdfs.ts` | PR 1, done | PDF to Images uses them |
| `textFonts.ts`, `textLayout.ts`, `textPdf.ts` | PR 6 | Page numbers and watermark |
| `pdfPages.ts` | PR 5 | Split |
| Thumbnails | When a second tool shows a page grid | Not before |

Rule: move without changing behaviour, in its own commit. The full PDF Studio suite must pass before and after.

## 4. How a job runs

```text
choose file > quick checks > open > settings > run (progress, cancel) > check result > download > clear
```

A shape to aim for when a third tool needs it. PR 1 uses a plain function with a signal and a progress callback:

```ts
type PdfJob<Options> = {
  run(input: Uint8Array[], options: Options, context: {
    signal: AbortSignal;
    progress(done: number, total: number): void;
  }): Promise<Array<{ name: string; type: string; bytes: Uint8Array }>>;
};
```

It is a function type, not a framework. Do not add a plugin system, a queue or a job history until a tool needs one.

### File checks

1. Size, before reading.
2. The first 1,024 bytes contain `%PDF-`. Do not trust the file extension.
3. Open with pdf.js, with a time limit of 15 s.
4. Page count and page size.
5. Tell apart: needs a password, only restricted, broken, empty, too large.

### Errors

One list of codes with plain messages. Raw library errors are never shown or sent anywhere.

| Code | Message |
| --- | --- |
| `needs-password` | This PDF has a password. Unlock it first, then try again. |
| `restricted` | This PDF limits what can be changed. |
| `broken` | We could not open this file. It may be damaged or not a PDF. |
| `too-large` | This file is larger than this tool can handle (limit: 50 MB). |
| `no-text` | We found no text in this PDF. It may be a scan. Try text recognition. |
| `out-of-memory` | Your device ran out of memory. Try fewer pages or a smaller file. |
| `engine-failed` | Part of this tool did not load. Check your connection and try again. |

## 5. Workers and loading

| Engine | Where it runs | Loaded when |
| --- | --- | --- |
| pdf.js | Its own worker | A file is chosen |
| pdf-lib | Page at first. Move to a worker if a task blocks for more than 200 ms | A file is chosen |
| Canvas and JPEG | Page now. OffscreenCanvas in a worker where supported | Needed |
| qpdf, PDFium | Our worker | The person starts the job |
| Tesseract | Its worker, with our addresses set | The person starts recognition, after we show the download size |

- **Cancel** ends the worker and starts a new one next time. For pdf.js, create the worker ourselves so it can be ended too.
- **Tesseract** downloads from an outside CDN unless told otherwise. `workerPath`, `corePath` and `langPath` must point to Darma. A test must fail if any other address is contacted.
- **No isolation headers are needed.** All tests worked without them.
- **pdf.js settings** stay as now: XFA off, no scripting. `useWasm: false` left JPEG 2000 and fax-style scans **blank**, also in PDF Studio previews. PR 1 fixes this by serving the pdf.js decoders from Darma.
- **Next.js:** browser stubs for `fs`, `path`, `crypto` and `module` already exist in `next.config.ts`. Confirm that qpdf and PDFium build under Turbopack in the PR that adds them.

Page code must not grow for people who do not use PDF tools. The engines must not appear in the first load of any page.

## 6. Memory

| Rule | Reason |
| --- | --- |
| Handle one page at a time. Set canvas width to 0 after use | Page pictures use the most memory |
| Keep a page picture under 16.7 million pixels. Lower the resolution if needed and say so | Older Safari limits |
| Do not hold both pdf.js and pdf-lib copies when one will do | PDF Studio holds both today |
| Hand buffers to workers instead of copying them | Avoids doubling memory |
| Write ZIP files without recompressing JPG or PNG | Saves time and memory |
| Release file links after 60 s and when leaving | 0 ms today may be too soon |

### Limits

| Setting | Start with | Change when |
| --- | --- | --- |
| Total file size | **50 MB**, as PDF Studio | 100 MB on desktop after Safari on a Mac passes. The desktop test at 111 MB used about 1 GB |
| Pages | **300**, as PDF Studio | After real device tests |
| Phones | **50 MB, provisional** | Lower it if a real iPhone or mid-range Android reloads the tab |
| OCR | **20 pages per run, provisional** | 20 pages may take 80 s on a desktop at the slowest measured speed |
| Time without progress | 30 s, then offer to stop | After use |

The reference site allows 100 to 200 MB. We should not match that without device evidence.

## 7. Security

| Threat | Safeguard |
| --- | --- |
| Malicious PDF | Keep pdf.js current. No scripting. Never put PDF text into the page as HTML |
| JavaScript inside a PDF | Not run. Output is built by copying pages into a new file, which removed it in our test. Compress saves the original structure, so it must remove scripts itself |
| Tiny file that expands hugely | Time limit, then end the worker. Check picture size before opening |
| Hostile HTML | `dompurify` 3.5.2 or later, in a sandboxed frame without scripts, with a policy that blocks all network requests |
| Office files (ZIP) | Limit entries and unpacked size before reading. Ignore outside links |
| XML | Use the browser's parser. No outside entities. Limit depth and size |
| Links in PDFs | Show the address. Never open by itself |
| Library updates | Pin exact versions. Check OSV in each PR. Store a checksum for each engine file |
| Spreadsheet formulas from a PDF | Write cells as text or numbers, never formulas |

**Content Security Policy:** Darma has a policy for miniPaint only. A strict `connect-src` on the PDF routes would let the browser itself enforce "no uploads". Google Analytics would have to be allowed or removed there. We recommend a small trial in PR 2.

### Passwords

- Kept in memory only while the job runs. Never in the address, storage, logs or analytics.
- Unlock needs the correct password. No guessing and no "try common passwords".
- qpdf can remove restrictions without the owner password. **Our tool must not do this silently.** Require the owner password.
- Warn before protecting: "We cannot recover this password."

### Redaction

1. Mark areas or search for words. Show every match for review.
2. Remove with PDFium.
3. Rebuild by copying pages into a new file. This drops metadata, attachments, scripts and old versions.
4. Remove form fields, comments and hidden layers.
5. Compress changed pictures.
6. **Check the output** by searching text, objects and metadata for the chosen words. If anything is found, do not offer the download.
7. If a page cannot be checked, offer to turn that page into a picture.

## 8. Privacy

**Never sent:** document contents, file names, extracted text, passwords, signatures, page counts, file sizes or error text.

**Allowed:** the page view that Darma already sends. PDF tools add no analytics events. If the team later wants to know whether tools work, use only "started", "finished" and an error code, after a separate decision.

Also:

- Do not put file names in the page title or address. Analytics sends both.
- Store nothing by default. "Recent tools" already stores tool names only.
- Do not offer to remember files.
- Say "Your files stay on your device" only on tools with an automated network test.

This has a limit: hosting still sees page visits, and Google Analytics still loads. The privacy text must not claim more than "your files are not uploaded".

## 9. Unsaved work

`useLeaveGuard` works well and has regression tests. In PR 1 it stays where it is, because one-step tools have nothing to lose. Move it to shared code when a tool other than PDF Studio has work worth protecting (forms, PR 8).

## 10. Working offline

After a tool has loaded its engine, processing must work without a connection. Tests must prove this. A service worker for full offline use is deferred.

## 11. Risks

| Risk | Response |
| --- | --- |
| pdf-lib is no longer maintained | Keep it behind `core/`. Test `@cantoo/pdf-lib` if a blocking fault appears |
| qpdf WASM wrapper is a small project | Pin it. PDFium also has encryption functions and is a second option |
| PDF Studio regressions while moving code | Move only, one PR at a time, full suite in three browsers |
| Hosting use from large engine files | Long cache times and versioned paths. Check Vercel usage after OCR ships |
| Too many tools to maintain | Release gates after each phase. Stop when need is met |
