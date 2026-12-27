# PDF Center: current state

Updated: 27 December 2026. This is the one status document. The [roadmap](PDF-CENTER-IMPLEMENTATION-ROADMAP.md) is history.

## State

- Batch 1 (hub and ten tools) is merged in [PR 142](https://github.com/fadeomar/Darma/pull/142).
- Everything below marked "new" is built and tested on `feat/pdf-center-complete`, from `main` at `6bb2f5fb`. **It is not merged or live.**

| Count | Number |
| --- | --- |
| Researched services | 46 |
| Available before | 23 |
| New, from the research list | 18 |
| Built, but closed until reviewed | 1 (redaction) |
| Not planned | 4 |
| Extra services, not in the research list | 12 |
| **Available in total** | **53** |

## New services from the research list

| Service | Where |
| --- | --- |
| Crop, resize | `/tools/crop-pdf`, `/tools/resize-pdf` |
| Add images, draw and shapes | PDF Studio, `?task=image` and `?task=draw` |
| Fill forms, flatten | `/tools/fill-pdf-form`, `/tools/flatten-pdf` |
| Protect, unlock | `/tools/protect-pdf`, `/tools/unlock-pdf` |
| Image to text | `/tools/image-to-text` |
| OCR and searchable PDF (two services, one tool) | `/tools/pdf-ocr` |
| Text to Word, tables to Excel | `/tools/pdf-to-word`, `/tools/pdf-to-excel` |
| Reader | `/tools/pdf-reader` |
| HTML, Word text and Excel tables to PDF | `/tools/html-to-pdf`, `/tools/word-to-pdf`, `/tools/excel-to-pdf` |
| Greyscale | `/tools/grayscale-pdf` |

## Extra services

Compare (`/tools/compare-pdf`), extract images (`/tools/extract-pdf-images`), remove blank pages (`/tools/remove-blank-pages`), blank PDF maker (`/tools/blank-pdf`), attachments (`/tools/pdf-attachments`), form builder (`/tools/pdf-form-builder`). Inside other tools: reverse order and odd/even pages (PDF Studio), contents list (reader), WebP (PDF to Images), picture watermark (Watermark), contact sheet (Pages per sheet).

## Closed until reviewed: redaction

`/tools/redact-pdf` returns 404 in production and is not in the hub, sitemap or tool lists. It removes content with PDFium, rebuilds the file from its pages, then searches the result and gives no file if anything is left.

It passes our own tests: 21 cases, with a marker hidden in 13 places in a file, plus split text, stamps, layers and turned pages. **Someone outside the team must try to recover the text first.** They can open it with a build that has `PDF_REDACTION_REVIEW=1`. To release it, remove that check from `page.tsx`, set the registry entry to `public`, `ready` and 100, and add it to `services.ts`.

## Not planned

PDF to PowerPoint, PowerPoint to PDF, Word to JPG, PowerPoint to JPG. The only reliable result is a picture of a page. See the [matrix](PDF-CENTER-FEASIBILITY-MATRIX.md). Also out: changing existing text, certificate signatures, password guessing, editing bookmarks.

## Decisions that differ from the plan

| Decision | Why |
| --- | --- |
| No ExcelJS, docx or docx-preview | These files are XML in a ZIP. `office.ts` reads and writes what we need, about 200 lines, with size limits |
| Word to PDF is a text tool with its own layout | Page breaks cannot match Word. The page and title say so |
| Greyscale changes the colours in the file | Text stays text. Pictures get a colour rule instead of being saved again |
| Arabic form answers are drawn with our fonts | The standard form font has no Arabic |
| Engines are served from `/pdf-engines/v1/` and kept by browsers for a year | Tools work offline once loaded. **Change the version in `engineFiles.ts` when an engine changes** |

New packages: `@neslinesli93/qpdf-wasm` 0.3.1, `@embedpdf/pdfium` 2.15.1, `tesseract.js` 7.0.0, and its English and Arabic language files. npm reports no advisories for them. Notices are in `/licenses/pdf-tools.txt`.

## How it fits together

- `src/features/pdf/`: opening, checks, drawing, text, forms, passwords, OCR, Office files.
- `src/features/pdf/page/`: page view, marks and leave warning, moved from PDF Studio without changes in behaviour.
- `src/features/pdf/ui/`: `PdfToolForm` (one PDF in, one result), `DocToolForm` (other files), `PdfToolPage` (guide, use cases, questions, limits).
- `src/app/tools/pdf-center/services.ts`: the hub list. Tests fail if a public PDF tool is missing.
- `scripts/pdfjs/`: copies engines and their workers to `public/`.

## Tests

| Check | Result |
| --- | --- |
| PDF tools in Chromium | All cases pass. New tools: output, privacy, offline use, axe in light and dark, 320 pixels |
| PDF tools in Firefox and WebKit | The 20 cases that open finished files pass. Two needed a second run after fixing the test |
| PDF Studio in Chromium | 79 of 79 |
| PDF Studio in Firefox and WebKit | Export, images, drawing and page order: 5 of 5 each |
| Redaction in the browser | Both methods pass, on a development server |
| Unit tests | 2 fail on `main` too, both about the SVG library's registration. `elements/[slug]` also failed before this work. A typography test timed out once in the full run and passes alone |
| SEO page check | 362 pages, 0 errors, 0 warnings |
| OCR on clean, computer-made pages | English 0%, Arabic 0.7% of characters wrong. **Do not publish these as accuracy claims** |

## Bugs found on the way, and fixed

- The Copy button in PDF to Text, live since batch 1, copied nothing.
- Page images from PDF to Images had faint coloured edges on small text on Windows.
- pdf-lib makes a broken file when an attachment has certain Arabic letters in its name. We write attachments ourselves.
- qpdf prints the password to the console. Its worker now keeps that to itself.

## Not tested

- Safari, a real iPhone or a real Android phone.
- A screen reader, or people with access needs. Automated checks do not prove WCAG conformance.
- New files in Acrobat, Apple Preview, Word or Excel. They were read with pdf.js, PDFium, pdf-lib and our own readers.
- Ten real public forms, 20 real tables, 40 real photos and scans, as the QA plan asks. All test files were made for the tests.
- The print window in HTML to PDF, and the PDF it saves.
- Memory use for large files, and OCR speed on a phone.

## Known limits

- Each page lists its own limits. Most tools take one PDF, up to 50 MB and 300 pages. OCR takes 50 pages at a time.
- PDF Studio, split and remove blank pages drop bookmarks and form fields.
- A searchable PDF has text but no headings or reading order, so it is not fully accessible.

## Next

1. Outside review of redaction.
2. Try the new tools on a real iPhone and Android phone, then set limits from the result.
3. Open sample results in Acrobat, Preview, Word and Excel.
4. A fluent Arabic reader checks forms, OCR and Word results.
5. A licence for Darma's own code is still undecided.
