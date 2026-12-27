# PDF Center: master roadmap

Updated: 27 December 2026. **History.** This was the plan. Batch 1 (PR 142) is merged, and the rest was built together as one change, not as a pull request for each row. The [current state](CURRENT-STATE-AND-NEXT-STEPS.md) says what exists. The acceptance rules in section 4 and the gates in section 5 still apply.

## 1. Goal

Build every PDF service that can give reliable, useful results entirely in the browser. Services are released in order. There is no point at which the project stops to wait for usage figures.

Agreed rules:

- Reuse PDF Studio. Do not rebuild what it already does.
- MIT, Apache-2.0, BSD and similar licences only. AGPL needs its own review and approval.
- BentoPDF is a reference for ideas, not a source of code.
- No accounts, emails, paid services, database or server processing.
- A tool appears only when it works. No placeholder pages.
- A conditional service ships only if its test passes. If not, we write down why and leave it out.

## 2. Workstreams

| # | Workstream | Services | PRs |
| --- | --- | --- | --- |
| 1 | Shared processing | File checks, opening, drawing, page ranges, downloads, workers | 1, then as needed |
| 2 | Hub and discovery | Hub, search, links, redirects | 2 |
| 3 | Pages | Merge, organise, rotate, delete, extract (live). Split, crop, resize, N-up, booklet | 5, 9, 10 |
| 4 | Editing and signing | Text, highlight, sign (live). Images, drawing, forms, flatten, page numbers, watermark, reader | 6, 8, 11, 23 |
| 5 | Conversions | PDF to images and ZIP. Images, text and XML to PDF. PDF to text | 1, 3, 12 |
| 6 | Compression | Compress, greyscale | 4, 19 |
| 7 | OCR | Image to text, OCR, searchable PDF, in Arabic and English | 14, 15 |
| 8 | Passwords | Protect, unlock | 13 |
| 9 | Privacy | PDF info, edit and remove metadata, redaction | 7, 16 |
| 10 | Office | Tables to Excel, text to Word. Conditional: Word, Excel and HTML to PDF | 17, 18, 20, 21, 22 |
| 11 | Quality | Accessibility, SEO, speed, real devices | Every PR, and section 6 |

## 3. Order of work

Size compares PRs with each other: S, M or L.

| PR | What | Size | Needs | New library | State |
| --- | --- | --- | --- | --- | --- |
| 1 | Shared core and PDF to Images, with ZIP | M | None | None | **Batch 1** |
| 2 | Hub at `/tools/pdf-center`, redirects and links | M | 1 | None | **Batch 1** |
| 3 | Images to PDF | S | 1 | None | **Batch 1** |
| 4 | Compress | M | 1 | None | **Batch 1** |
| 5 | Split | S | 1 | None | **Batch 1** |
| 6 | Page numbers and watermark | M | 1 | None | **Batch 1** |
| 7 | PDF info, edit and remove metadata | S | 1 | None | **Batch 1** |
| 8 | Fill and flatten forms | L | 6 | None | Confirmed |
| 9 | Crop and resize | M | 1 | None | Confirmed |
| 10 | N-up and booklet | M | 5 | None | **Batch 1** |
| 11 | PDF Studio: add images and drawing | M | None | None | Confirmed |
| 12 | PDF to text. Text and XML to PDF | M | 6 | None | **Batch 1** |
| 13 | Protect and unlock | M | 1 | qpdf WASM, 460 KB | Confirmed |
| 14 | Image to text | M | 1 | Tesseract.js, 2.2 to 3.5 MB per language | Confirmed |
| 15 | OCR and searchable PDF | L | 6, 14 | None | Confirmed |
| 16 | Redaction | L | 7, 13 | PDFium WASM, 2.1 MB | Confirmed, with an outside review |
| 17 | PDF tables to Excel | L | 12 | ExcelJS, 270 KB | Confirmed |
| 18 | PDF text to Word (beta) | L | 12 | docx, 96 KB | Confirmed |
| 19 | Greyscale | M | 4 | None | Conditional |
| 20 | HTML to PDF | M | DOMPurify update | None | Conditional |
| 21 | Excel to PDF | L | 6, 17 | None | Conditional |
| 22 | Word to PDF | L | Its own study | LibreOffice WASM, 50 MB or more | Conditional |
| 23 | Reader with search | M | 2 | None | Confirmed, low priority |

PRs that do not depend on each other can swap places. Password, OCR and redaction work may start earlier if someone is free to test it.

### Not planned

PDF to PowerPoint, PowerPoint to PDF, Word to JPG and PowerPoint to JPG stay in the [matrix](PDF-CENTER-FEASIBILITY-MATRIX.md) as "not recommended". The last three depend on the same engine as PR 22. If that study passes, look at them again.

Also out of scope: changing existing text, certificate signatures and password guessing.

## 4. Acceptance

Every PR must also pass section 5.

| PR | Accepted when |
| --- | --- |
| 1 | See section 7 |
| 2 | Lists only working services, including the PDF Studio tasks. A new visitor can say what is available and that files stay on the device. Redirects and links follow the [SEO strategy](PDF-CENTER-SEO-STRATEGY.md). The hub is in the sitemap once |
| 3 | Photos are the right way up. Location data is not in the output. Order can be changed by keyboard and touch. 50 photos work within the limit |
| 4 | JPEG, PNG and transparent images work. Others are left alone, never broken. The result is never larger. Text is identical. Before and after view. Scripts in the file are removed |
| 5 | Ranges, every N pages, and one file per page. Each page appears exactly once unless chosen otherwise |
| 6 | Upright and correctly placed on rotated and mixed pages. Arabic text and both digit styles. PDF Studio text export is unchanged |
| 7 | Test marker is gone from Info, XMP and attachments. The page says what is not removed |
| 8 | 10 public forms look right in Acrobat, Preview and Chrome. Arabic answers display. Unsaved answers are protected |
| 9 | Preview matches output within 1 point. The page says whether cropped content is hidden or removed |
| 10 | A printed, folded booklet reads in order, in both directions. Rotated pages are upright |
| 11 | Drawing has a keyboard alternative. Photo location data is not copied in. Existing suite passes |
| 12 | At least 98% of text correct in one-column files. Scans get a clear message. Text to PDF reads back as typed. XML loads nothing from outside |
| 13 | AES-256 confirmed. Opens in Acrobat, Preview and Chrome only with the password. Wrong password gives no file. Restrictions are not removed without the owner password |
| 14 | At least 95% of characters right on clean printed scans in both languages, from 40 varied images. All files come from Darma. Size is shown before download. Tested on real phones |
| 15 | Looks identical. Phrase search works in Acrobat, Preview, Chrome and Edge, in both languages. Does not use Tesseract's own PDF output |
| 16 | Every redaction test in the [QA plan](PDF-CENTER-QA-PLAN.md) passes, and someone outside the build team fails to recover the text |
| 17 | At least 95% of cells right in 20 varied lined tables. People can check and correct before download. No formulas are written |
| 18 | At least 98% of text correct in one-column files. Columns and scans are detected and explained. Opens in Word and LibreOffice |
| 19 | Text can still be selected. If only pictures of pages are possible, do not ship |
| 20 | No script runs and nothing is requested. Clearer than the browser's own print |
| 21 | No cells cut off. Headings repeat. Dates, currencies and Arabic sheets are right |
| 22 | Page count matches Word in 18 of 20 files, and the download size is acceptable on a phone |
| 23 | Search, zoom to 400% and keyboard use. Tested with a screen reader |

## 5. Gates for every PR

1. PDF Studio suite passes in Chromium, Firefox and WebKit.
2. Real output files are opened and checked, not only the interface.
3. Network test proves no document data leaves the browser.
4. Broken, encrypted and oversized files, cancelling and recovery are tested.
5. Arabic and Unicode cases are included.
6. Automated accessibility check has no A or AA errors, in light and dark. Keyboard use is tested.
7. Works at 320 px wide.
8. Unit tests, type check, lint, `check:tools` and production build pass. Known failures on `main` are named.
9. New libraries: licence, notices, version, size and advisories are recorded.
10. No PDF engine in first-load code.
11. The state document says what was not tested. Browser engine tests are never described as Safari or phone tests.
12. A maintainer approves the push, the merge and the release. Merging to `main` deploys to production.

## 6. Checks across releases

| When | What |
| --- | --- |
| After PR 2 | Five people try three tasks from the [UX plan](PDF-CENTER-UX-PLAN.md). Fix what they struggle with |
| Before PR 4 is released | First test on a real iPhone and a mid-range Android. Set phone limits from the result |
| After PRs 5, 12 and 18 | Review speed, page weight and search data for all PDF pages |
| Before PR 16 is released | Outside review of redaction |
| Each month while tools are live | Check library advisories, pdf.js first |

These checks change what we fix. They do not stop the next PR from starting.

## 7. PR 1

Now part of batch 1. See the [current state](CURRENT-STATE-AND-NEXT-STEPS.md).

## 8. Undoing a release

Set `visibility: "unlisted"` and `status: "in_progress"` in the registry. The tool leaves the sitemap and gets `noindex`. The hub reads the registry, so its card goes too. There is no stored data to move. Code moved out of PDF Studio cannot be withdrawn this way, so it moves without changing behaviour.

## 9. Decisions

| Decision | State |
| --- | --- |
| Full confirmed scope, in phases | Agreed |
| Permissive licences only | Agreed |
| Hub at `/tools/pdf-center` | Agreed |
| Apache-2.0 for Darma's own code | Preferred. Needs an audit of ownership, past contributions and third-party code first. **Not started** |
| DOMPurify update | Separate session and PR |
| Google Analytics on PDF pages | Open. Page views only for now |
| Real phones for testing | Open. Needed before PR 4 is released |
| Arabic interface | Open. Separate project |
