# PDF Center: current state

Updated: 27 December 2026. This is the one status document. The order of later work is in the [roadmap](PDF-CENTER-IMPLEMENTATION-ROADMAP.md).

## State

Batch 1 is built and tested locally on `feat/pdf-to-images`, based on `main` at `29b99d4a`. **It is not committed, pushed, merged or live.** No new libraries were added. A trial merge with `main` at `2a27207e` had no conflicts.

## Completed in batch 1

| Tool | Address |
| --- | --- |
| Hub | `/tools/pdf-center` |
| PDF to Images, with ZIP | `/tools/pdf-to-images` |
| Images to PDF | `/tools/images-to-pdf` |
| Compress PDF | `/tools/compress-pdf` |
| Split PDF | `/tools/split-pdf` |
| Page numbers | `/tools/pdf-page-numbers` |
| Watermark | `/tools/watermark-pdf` |
| PDF details: info, edit, remove | `/tools/pdf-metadata` |
| PDF to Text | `/tools/pdf-to-text` |
| Text to PDF, and XML as plain text | `/tools/text-to-pdf` |
| Pages per sheet and booklet | `/tools/pdf-n-up` |

With PDF Studio, 23 of the 46 services now work. The hub links to PDF Studio for merge, reorder, rotate, remove, extract, sign, add text and highlight.

Also changed:

- **Scanned pages were blank in PDF Studio previews** when stored as JPEG 2000 or fax images. Fixed by serving the pdf.js decoders from Darma.
- Download names keep Arabic and accented letters. Download links are kept for 40 seconds instead of being released at once. Both affect every tool that uses the shared helpers.
- Six category pages made from tags redirect to the hub: `pdf`, `documents`, `merge`, `sign`, `extract` and `reorder`.
- Licence notices are at `/licenses/pdf-tools.txt`. Run `node scripts/pdfjs/write-notices.mjs` when a PDF library changes.

## Remaining

| Next | Needs |
| --- | --- |
| Crop, resize, fill and flatten forms, images and drawing in PDF Studio | No new library |
| Protect and unlock | qpdf WASM |
| Image to text, searchable PDF | Tesseract.js |
| Redaction | PDFium WASM and an outside review |
| Tables to Excel, text to Word | ExcelJS, docx |
| Reader | Low priority |
| Conditional: greyscale, HTML, Excel and Word to PDF | Must pass their tests first |
| Not planned: PDF to PowerPoint, PowerPoint to PDF, Word to JPG, PowerPoint to JPG | See the [matrix](PDF-CENTER-FEASIBILITY-MATRIX.md) |

## How it fits together

- `src/features/pdf/`: opening, checks, drawing, page ranges, text writer, downloads.
- `src/features/pdf/ui/PdfToolForm.tsx`: one PDF in, settings, one result. A new one-step tool needs settings and a `run` function.
- `src/app/tools/pdf-center/services.ts`: the hub list. A test fails if a PDF tool is missing from it.

## Tests

| Check | Result |
| --- | --- |
| PDF tools, `npm run qa:pdf-center` | Chromium 60 of 60 on the final build, in two runs because the computer was shut down between them. In Firefox and WebKit, the 34 cases where engines can differ pass. After the last small change, 5 were run again in each |
| PDF Studio, `npm run qa:pdf-studio` | Chromium 73 of 73 after the text code moved. The full Firefox (72 of 72) and WebKit (70 of 71) runs were before that move. The WebKit miss was a timeout. That case and the export, text and clean-up cases passed in both after the move |
| Unit tests | 2,464 passed, 2 failed. `elements/[slug]/page.test.ts` was already failing on `main`. Minesweeper fails now and then: it passed 4 of 5 times when run alone, and this batch does not touch it |
| Type check, tool registry, production build | Pass |
| Lint, changed folders | No errors |
| SEO page check, 340 pages | 0 errors, 0 warnings |

The PDF tools suite opens the downloaded files and checks page order, size, text, colours, Arabic names and removed details. Each tool is also run without a connection, and its requests are searched for the file's name and contents.

On a desktop, 100 pages to JPG at 150 dpi took 5 to 7 seconds in all three browsers. Cancelling took under 0.7 seconds.

## Not tested

- Safari, a real iPhone or a real Android phone. WebKit and phone sizes were emulated on Windows.
- A screen reader. Automated checks do not prove WCAG conformance.
- Opening the new files in Acrobat, Apple Preview or Word.
- A printed and folded booklet.
- Total browser memory for large conversions. An attempt to measure it did not finish. Limits stay at 50 MB and 300 pages until phones are tested.
- JBIG2 scans. They use the same decoder file as fax images, which was tested.

## Known limits

- Files with a password cannot be opened. Files that only limit changes can be turned into images or text, but not edited.
- Compress works on JPEG and simple RGB or grey pictures. It leaves CMYK, fax and unusual ones alone.
- Splitting and pages per sheet drop bookmarks, links and form fields.
- Whether a PDF's accessibility tags survive has not been measured.

## Open decisions

- A licence for Darma's own code. Apache-2.0 is preferred, after an audit.
- Phones for testing.
