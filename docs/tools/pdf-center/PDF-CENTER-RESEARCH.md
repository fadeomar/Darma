# PDF Center: research and test results

Date: 26 December 2026. Status: planning only. Nothing here has been built into Darma.

Read this first, then the [feasibility matrix](PDF-CENTER-FEASIBILITY-MATRIX.md) and the [roadmap](PDF-CENTER-IMPLEMENTATION-ROADMAP.md).

How claims are marked:

- **Tested**: we ran it on 26 December 2026. Results are in [poc-results.json](evidence/poc-results.json).
- **Read**: taken from source code, a registry or an official page.
- **Vendor claim**: the company says so. We did not check it.
- **Assumption**: our judgement. Needs checking before we rely on it.

## 1. Main findings

1. Most of the requested services can run fully in the browser with permissive licences.
2. PDF Studio already covers merging, reordering, rotating, deleting, extracting, adding text, highlighting and visible signatures. These should not be rebuilt.
3. Real redaction works in the browser. PDFium removed the chosen text and image area and kept the rest of the page as real text. It left the same words in metadata and an attachment, so a clean-up step is essential.
4. Arabic OCR is accurate on clean printed text, but the searchable PDF that Tesseract makes stores Arabic backwards. Darma's own text writer fixes this.
5. Compression works well for photos and scans and does nothing for text-only files. The tool must say so.
6. PDF to Word works for simple one-column text. A two-column page came out in the wrong order.
7. Office to PDF is the weakest area. Nothing we tested gives reliable page layout without a download of 50 MB or more.
8. The reference site sends OCR and Office conversion to its server, by its own description. Darma would be more private, but not equal in Office quality.

## 2. Repository baseline

| Item | Value |
| --- | --- |
| Baseline commit | `d072f97ef178936d4d5a9765ad231603c0739ab4` on `origin/main`, 26 December 2026 |
| Planning branch | `docs/pdf-center-planning`, in a separate worktree. No commits added |
| Main checkout | `feat/pdf-studio-v1` at `2a24142`, with an untracked `AGENTS.md`. Behind `main`. Not touched |
| Open pull requests | 77 (eslint), 76 (vitest), 73 (22 dependency updates). All from Dependabot |
| Production | `/tools/pdf-page-organizer` returned 200. Latest production deployment seen during the audit was `bc5eb8f`. PRs 125 and 126 merged later |
| Other worktrees | Atlas, BMI, Explore, PDF Studio QA and Bridge Master. Not touched |
| Stack | Next.js 16.5, React 19, TypeScript, Tailwind 3, Vitest, Playwright |

`origin/main` moved from `bc5eb8f` to `d072f97` during this work. Those commits did not change PDF Studio or dependencies.

### What already exists

PDF Studio lives in `src/app/tools/pdf-page-organizer/` (about 4,000 lines including tests). The public name is PDF Studio. The address is still `/tools/pdf-page-organizer`.

| Need | Existing code | Reuse |
| --- | --- | --- |
| Open and render | `pdfPreview.ts`, `PageThumbnail.tsx`, `PageView.tsx` | Move to shared code |
| Rebuild pages | `pdfPages.ts` | Move to shared code |
| Arabic and Latin text as real PDF text | `textFonts.ts`, `textLayout.ts`, `textPdf.ts` | Move to shared code. This is the most valuable part |
| Marks and signatures | `pageMarks.ts`, `MarkLayer.tsx`, `SignaturePanel.tsx` | Keep in PDF Studio |
| Page ranges | `pageRange.ts` | Move to shared code |
| Unsaved work | `useLeaveGuard.ts`, `unsavedChanges.ts`, `LeaveDialog.tsx`, `src/lib/navigationGuard.ts` | Share the guard. Keep the PDF Studio rules |
| Download | `src/features/tools/export/downloadBlob.ts`, `fileNames.ts` | Reuse after two fixes (below) |
| Browser tests | `scripts/qa/pdf-studio.mjs` | Regression gate for every PR |
| Dependencies | pdf-lib 1.17.1, pdfjs-dist 6.5.438, harfbuzzjs, fontkit, bidi-js, jszip | Already installed |

**Tested:** all 44 PDF Studio unit tests pass at the baseline.

**Tested on production:** we opened two synthetic files in PDF Studio and downloaded the result. Opening them loaded about 338 KB of code from Darma. Export made no network requests. No request contained the file names or the test marker. The only non-GET request was the Google Analytics page view on load.

### Problems found in shared code

| Finding | Effect | Where it is handled |
| --- | --- | --- |
| `safeFileName` removes every non-Latin letter. `دليل الحديقة.pdf` becomes `.pdf`, and `Résumé.pdf` becomes `rsum.pdf` | Arabic file names would be lost as soon as we name downloads after the source file | PR 1 |
| `downloadBlobFile` releases the file link after 0 ms | **Assumption:** risk of failed large downloads, mainly in Safari | PR 1 |
| `dompurify` is locked at 3.2.4, which has 24 published advisories in OSV. 3.5.2 has none | Used now in Markdown Previewer. We did not check which advisories apply there. Needed for any HTML or Word work | Separate fix, before any HTML or Word experiment |
| Darma has no licence file of its own. GitHub shows "Apache-2.0", but the only licence file at the root is `LICENSE.yqnn-svg-path-editor`, for a third-party tool | The project's own terms are unclear | Decision for the maintainers |
| `docs/tools/pdf-page-organizer/CURRENT-STATE-AND-NEXT-STEPS.md` said PR 123 was not merged. It was merged on 25 December 2026 | Out of date | Corrected with this work |
| No GitHub workflow runs the full unit tests or type check | Regressions depend on local checks and the Vercel build | Release gates in the QA plan |

## 3. Reference site: pdfcenter.org

Sources: all 11 screenshots in the ZIP, the live site in English and Arabic, and synthetic files.

### Inventory

27 tools in six groups:

| Group | Tools |
| --- | --- |
| Edit and optimise | Edit PDF, Compress PDF, Recognise text (OCR) |
| Merge, split, organise | Merge, Split, Organise, Rotate, Crop, Delete pages, Extract pages |
| Convert from PDF | Images, Word, Excel, PowerPoint |
| Convert to PDF | Images, Word, Excel, PowerPoint, TXT, HTML, XML |
| Other conversions | Word to JPG, PowerPoint to JPG, Image to text |
| Sign and security | Sign, Protect, Unlock |

The editor also has View, Annotate, Shapes, Insert, Form, Redact, Edit text and Measure tabs, plus search, print and share.

Requested by us but not listed there as separate tools: resize pages, N-up, booklet, page numbers, watermark, flatten, metadata tools, PDF info, greyscale, PDF to text and a separate reader.

### How it works

| Topic | What we saw |
| --- | --- |
| Discovery | One large upload area, then a flat grid of tools. A menu groups the same tools. No search |
| Upload | Click or drag. Limits are shown before choosing: 100 MB in the editor, 200 MB for page tools |
| Page tools | Pick files, arrange, one action button, result page with "Keep going with another tool" |
| PDF to Word | Opens the shared editor with the export dialog already set to Word |
| Editor | Loads EmbedPDF (PDFium compiled for browsers). This is MIT licensed |
| OCR | Asks for a file name before processing |
| Processing label | Each tool says "Runs on your device" or "Runs on our server" |
| Mobile | No sideways scrolling at 390 px on the home page or Arabic merge page |
| Languages | At least 13, including Arabic with right-to-left layout |
| Accounts | Log in is optional. Merge worked without one. Signed-in users' files are kept until deleted |

### Privacy and network behaviour

| Check | Result |
| --- | --- |
| Merge two synthetic PDFs | **Tested.** Ran in a worker. The only POST requests to pdfcenter.org were Cloudflare page timing. We did not inspect requests to Google |
| Open a PDF for Word export | **Tested.** Opened locally. No upload was seen before the final Download button |
| OCR and Office conversion | **Vendor claim.** The site says these files go to its server and are deleted after conversion. Searchable PDFs are kept for up to 7 days |
| Tracking | **Tested.** Google Tag Manager and Google Analytics cookies are set. We saw no consent choice in the pages we read |

We stopped at the final Download button for Word and OCR, so we did not see the upload itself. We also did not test its error messages, its real size limits or sign-in.

### SEO

**Read:** each tool has its own address, canonical, language alternates, a short how-to, questions and links to related tools. It uses `FAQPage`, `HowTo`, `WebApplication` and `BreadcrumbList` markup. Titles are short ("Merge PDF · PDF Center"). `/sitemap.xml` returned 404.

### What to take and what to avoid

Take: the processing label on every tool, limits shown first, one main action, and the next step after a result.

Avoid: 27 equal cards with no search, asking for a file name before work starts, a session address that looks shareable, and tracking next to privacy claims.

No code, icons, text or branding from the site will be used.

## 4. Other products

| Product | Where files go | Kept for | Free limits |
| --- | --- | --- | --- |
| [PDF24](https://tools.pdf24.org/en/faq) | Its servers | Within 1 hour | Says none |
| [iLovePDF](https://www.ilovepdf.com/help/security) | Its servers | Within 2 hours. Signed files 5 years | [Per tool](https://www.ilovepdf.com/pricing), for example 15 MB for Office and OCR |
| [Smallpdf](https://smallpdf.com/privacy) | Its cloud providers | 1 hour | Limited, no figures found |
| [Stirling-PDF](https://docs.stirlingpdf.com/Cloud/Files-and-Privacy/) | Its cloud, your server or your computer | Depends on setup | Self-hosted default 2,000 MB |
| [BentoPDF](https://github.com/alam00000/bentopdf) | Browser | Not applicable | Says none |

These are vendor claims, read on 26 December 2026.

- **BentoPDF** is the closest match, but it is AGPL-3.0 or paid. So are its compression engine, PyMuPDF and Ghostscript parts. We must not copy its code. It shows that a browser-only PDF suite is realistic.
- **Stirling-PDF** is not plainly MIT. Several folders have a [proprietary licence](https://github.com/Stirling-Tools/Stirling-PDF/blob/main/LICENSE). Its processing runs on a server or desktop. Do not reuse code without checking the folder.
- BentoPDF's repository also contains a "redact" routine that only draws black boxes. We do not know if it is still used. Darma must never do this.

## 5. Libraries

Versions, licences and dates were **read** from npm and GitHub on 26 December 2026. Sizes are **tested**: minified, then gzip. Advisories are from [OSV](https://osv.dev).

### Recommended

| Library | Licence | Gzip size | Upkeep | Use |
| --- | --- | --- | --- | --- |
| pdfjs-dist 6.5.438 (installed) | Apache-2.0 | 136 KB + 378 KB worker | Active | Viewing, page images, text |
| pdf-lib 1.17.1 (installed) | MIT | 182 KB | No npm release since 2022 | Page changes, forms, images |
| harfbuzzjs, fontkit, bidi-js (installed) | MIT | In PDF Studio already | Active | Arabic text |
| jszip 3.10.1 (installed) | MIT or GPL-3.0. We choose MIT | 30 KB | Active | ZIP downloads |
| @neslinesli93/qpdf-wasm 0.3.1 | ISC wrapper, qpdf is Apache-2.0 | 460 KB | Small project (41 stars), updated November 2026 | Passwords |
| @embedpdf/pdfium 2.15.1 | MIT wrapper. PDFium's own notices must be added | 2.1 MB | Active | Redaction |
| tesseract.js 7.0.0 | Apache-2.0 | 34 KB + about 1.5 MB engine | Active | OCR |
| tessdata_fast | Apache-2.0 | English 2.0 MB, Arabic 0.7 MB | Stable | OCR languages |
| exceljs 4.4.0 | MIT | 270 KB | Last release December 2024 | Excel files |
| docx 9.21.0 | MIT | 96 KB | Active | Writing Word files |
| dompurify 3.5.2 | Apache-2.0 or MPL-2.0 | Not measured | Active | Cleaning HTML |

None of these versions has a known advisory in OSV, except the installed `dompurify` 3.2.4. pdf.js had two serious script-running flaws in older versions ([CVE-2024-4367](https://github.com/mozilla/pdf.js/security/advisories/GHSA-wgrm-67xf-hhpq) and [CVE-2026-16633](https://osv.dev/vulnerability/CVE-2026-16633), fixed in 6.2.108). Our version is newer than both fixes. It must be kept current.

### Considered

| Library | Decision |
| --- | --- |
| docx-preview 0.4.1 (Apache-2.0, 51 KB) | Only for a labelled Word preview experiment. Does not split pages by itself |
| mammoth 1.13.1 (BSD-2-Clause, 92 KB) | Good for Word to clean text. Drops headers and text direction, so not for Word to PDF |
| pptxgenjs 4.0.1 (MIT, 126 KB) | Writes slides, but cannot turn a PDF into an editable deck by itself |
| pptx-preview 1.0.7 (ISC, 431 KB) | Not recommended. No public repository listed. One test deck rendered no text and gave no error. Another added a Chinese label to a chart |
| @cantoo/pdf-lib 2.11.1 (MIT) | Active fork of pdf-lib. Our fallback if pdf-lib becomes a blocker. Not tested |
| xlsx 0.18.5 on npm | Avoid. Two advisories, and npm has no fixed version |
| MuPDF, PyMuPDF, Ghostscript, coherentpdf, scribe.js | Avoid. AGPL-3.0 |
| LibreOffice for browsers ([zetajs](https://zetaoffice.net/), [@matbee/libreoffice-converter](https://github.com/matbeedotcom/libreoffice-document-converter)) | Not now. About 50 to 77 MB compressed, needs special isolation headers, and we have not tested it |

### Licence duties

- Add a `THIRD-PARTY-NOTICES` file and a public notices page in the first PR that adds a library.
- Include notices for what is inside the WebAssembly files: qpdf, PDFium, Tesseract and Leptonica.
- AGPL code would place source-sharing duties on the whole site. We recommend a simple rule: no AGPL or GPL-only code.
- This is our reading, not legal advice.

## 6. Proofs of concept

All tests ran on one Windows 11 computer on 26 December 2026, outside the application, with synthetic files. Browsers: Chromium 161 (headless), Firefox 162 and WebKit 27.2 through Playwright. The scripts are in [evidence/lab](evidence/lab). No special isolation headers were needed for any of them.

### 6.1 Compression: works for images

| File | Setting | Before | After | Saved | Time |
| --- | --- | --- | --- | --- | --- |
| 6 photo pages | 220 dpi, quality 85 | 13.9 MB | 5.1 MB | 63% | 2.1 s |
| 6 photo pages | 150 dpi, quality 75 | 13.9 MB | 1.6 MB | 88% | 1.3 s |
| 6 photo pages | 110 dpi, quality 60 | 13.9 MB | 0.65 MB | 95% | 1.1 s |
| Scan, 300 dpi | 150 dpi, quality 60 | 646 KB | 53 KB | 92% | 0.2 s |
| PNG picture | 150 dpi, quality 75 | 3.5 MB | 3.5 MB | 0% | Skipped: our test handled JPEG only |
| Text, 300 pages | Any | 386 KB | 386 KB | 0% | 0.4 s |

- Text stayed identical in every case.
- Picture difference (PSNR, higher is closer) was 36 to 44 dB. It was measured at about 108 dpi, so it does not show loss at high zoom. People need to check the preview.
- Repacking with qpdf saved 0% on photos and 2.5% on text.
- Still needed: PNG and transparent images, CMYK, shared images and pictures shown at several sizes.

### 6.2 OCR in Arabic and English: works on clean print

| Scan | English errors | Arabic errors | Time per page |
| --- | --- | --- | --- |
| 300 dpi, straight | 0% | 0% | 3.8 to 3.9 s |
| 200 dpi, slight tilt | 0% | 1.6% of characters, 9.3% of words | 2.0 s |
| 110 dpi, tilted and noisy | 0.3% | 0% | 1.1 s |

These are computer-made scans of one page in one clean font. Real scans, photos, stamps, tables, handwriting and diacritics will do worse. Do not publish these numbers as accuracy claims.

### 6.3 Searchable PDF: needs our own text layer

| Method | English | Arabic |
| --- | --- | --- |
| Tesseract's own PDF | Correct | **Letters reversed. 71 to 81% character errors when read back** |
| Darma's text writer, invisible | Correct | Same as the OCR text, 0 added errors. Search for a phrase works |

The page looked identical, and the file grew by about 4 to 6 KB. It was read back with pdf.js only. Acrobat, Preview, Chrome and Edge still need checking by hand.

### 6.4 Passwords: work

- qpdf added AES-256 protection and removed it with the right password, for files from 1 KB to 13.9 MB, in under 1 second.
- With no password or a wrong one, pdf.js refused the file and qpdf wrote no output.
- Arabic text survived.
- A file that only restricts printing opens without a password in pdf.js, but pdf-lib refuses it.

### 6.5 PDF to Word: simple text only

| Case | Result |
| --- | --- |
| One-column English | 0% errors, 5 of 5 paragraphs, both headings found |
| One-column Arabic | Same, with right-to-left paragraphs |
| Scan | No text at all. Needs OCR first |
| Two columns | **Wrong. Lines from both columns were mixed** |

We did not test pictures, tables, lists, headers, footnotes or real-world files. The result was read back with Mammoth, not opened in Word.

### 6.6 Tables

| Case | Result |
| --- | --- |
| Table with lines | 20 of 20 cells. Numbers became real Excel numbers |
| Table without lines | 20 of 20 cells |
| Wrapped text and empty cells | Columns correct, but one wrapped row became two rows |

Merged cells, several tables per page, Arabic tables and rotated pages were not tested.

### 6.7 Office files

| Test | Result |
| --- | --- |
| Word shown with docx-preview | Text, table, header and Arabic direction kept. 90 paragraphs became **one page 3,518 px tall** instead of A4 pages |
| Printed to PDF by the browser | 4 pages with real text. Page breaks are the browser's, not Word's. Arabic was **stored reversed and in the wrong letter forms** when read back with pdf.js |
| Word read with Mammoth | Table and Arabic text kept. Header and direction lost |
| PowerPoint shown with pptx-preview | Unreliable (see libraries) |

### 6.8 Permanent redaction: works with a clean-up step

| Method | Text gone from page | Gone from file | Rest of page still text |
| --- | --- | --- | --- |
| Black box drawn on top | **No** | **No** | Yes |
| Page turned into a picture | Yes | Yes | No |
| PDFium redaction only | Yes | **No.** Left in metadata and an attachment | Yes |
| PDFium, then rebuild the document | Yes | Yes | Yes |

PDFium redaction gave the same result in Chromium, Firefox and WebKit. It also worked on Arabic text and on part of a scanned page, where it blacked out the pixels in the picture itself. That picture grew from 0.47 MB to 2.9 MB, so it needs compressing again.

Not tested: form fields, comments, hidden layers, text split across fonts, reused page parts and earlier versions kept inside a file. **No redaction tool may ship until these pass.**

### 6.9 Large files

Chromium on the desktop:

| File | Pages | Open (pdf.js) | Export | Memory increase at peak |
| --- | --- | --- | --- | --- |
| 13.9 MB photos | 6 | 0.1 s | 0.1 s | 290 MB |
| 55 MB photos | 24 | 0.6 s | 0.2 s | 790 MB |
| 111 MB photos | 48 | 0.5 s | 0.2 s | 1,040 MB |
| 208 MB photos | 90 | 0.2 s | 0.6 s | 1,430 MB |
| 0.4 MB text | 300 | 0.1 s | 0.1 s | Not reliable: earlier runs had not been released |

Memory is the sum of browser processes, so it overstates a little. Memory is the limit, not speed.

Opening a 55 MB file and drawing 24 small pages took 1.6 s in Chromium, 2.5 s in Firefox and **11.3 s in WebKit**. This was Playwright's WebKit on Windows, not Safari.

### 6.10 Phones

Pixel 7 emulation with the main thread slowed four times:

| File | Open | Page image | Export | Memory increase |
| --- | --- | --- | --- | --- |
| 13.9 MB | 0.4 s | 0.17 s | 0.2 s | 240 MB |
| 42 MB | 0.4 s | 0.14 s | 0.9 s | 775 MB |
| 300 pages of text | 0.5 s | 0.05 s | 0.6 s | Not reliable |

This slows the page but not workers, and does not copy a phone's memory limits. **It is not evidence for real phones.** OCR on a phone was not measured.

Safari limits canvas size. [Reports](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/) give about 16.7 million pixels on older versions. An A4 page at 300 dpi is 8.7 million, which fits. An A3 page at 300 dpi is 17.4 million, which does not.

### 6.11 Broken and hostile files

| File | pdf.js | pdf-lib |
| --- | --- | --- |
| Cut short, garbage, empty | Clear error | Error |
| Wrong index address | Repaired and opened | Opened |
| Contains JavaScript | Opened. Script not run, no network request | Script **kept** if saved again, **removed** when pages are copied into a new file |
| 0.6 MB file that expands to 600 MB | Opened, but took 11.8 s | Opened quickly |

Asking pdf.js to stop the last file took 6.3 s. Our own workers must be ended with `terminate()`, not asked to stop.

### 6.12 Other page tools

| Test | Result |
| --- | --- |
| Five pages on one sheet | Works, text kept. Page rotation is ignored and must be handled |
| Crop | Works, but hidden content **comes back** if the crop is undone. Must be explained, or removed for good |
| Fill and flatten a form | Works in English. Arabic fails with pdf-lib's default font |
| Copy a page with form fields | Fields stop working. PDF Studio already warns about this |
| Remove author and title | **Corrected:** this first check looked for plain text only and missed other encodings. The built tool deletes the old objects, and its test searches every encoding |
| Text from 300 pages | 0.6 s |
| 30 pages to JPG at 150 dpi in a ZIP | 0.8 s, 9 MB |

## 7. Not established

- Behaviour on a real iPhone, a real Android phone or Safari on a Mac.
- Screen reader use of any new design.
- OCR quality on real scans.
- Search demand. We have no keyword data.
- Whether output opens correctly in Word, Excel, Acrobat and Preview.
- PDF greyscale, resize, booklet, page numbers and watermark. These use known methods but were not run.
- WebAssembly behaviour inside the Next.js build. The lab used its own bundle.
