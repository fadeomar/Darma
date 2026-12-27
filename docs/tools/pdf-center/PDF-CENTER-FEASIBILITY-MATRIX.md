# PDF Center: feasibility matrix

Date: 26 December 2026. Baseline: `d072f97`. PR numbers and order are in the [roadmap](PDF-CENTER-IMPLEMENTATION-ROADMAP.md). All 46 requested services are covered. Test evidence is in the [research document](PDF-CENTER-RESEARCH.md), section 6.

## How to read this

**Class**

| Code | Meaning |
| --- | --- |
| E | Existing and reusable |
| F | Fully feasible in the browser |
| L | Feasible with limitations |
| X | Requires experimental validation |
| N | Not recommended under Darma's architecture |

**Priority:** P1 first release, P2 next, P3 later, P4 only if people ask for it.
**Effort:** S (small), M (medium), L (large). These compare services. They are not dates.
**Proof:** Done, Partial or To do.

**Shared facts, so they are not repeated in every row**

| Code | Library and licence | Download (gzip) | Browsers tested | Memory |
| --- | --- | --- | --- | --- |
| PL | pdf-lib, MIT | 182 KB (installed) | Chromium, Firefox, WebKit | About the file size again, per open copy |
| PJ | pdf.js, Apache-2.0 | 514 KB (installed) | All three | Page images: 4 bytes per pixel. A4 at 300 dpi is 35 MB |
| TX | Darma text writer (HarfBuzz, fontkit, bidi-js, Noto), MIT and OFL | About 340 KB of code, plus 823 KB of fonts before compression | All three (existing QA suite) | Low |
| ZP | JSZip, MIT option | 30 KB (installed) | Chromium | About the output size |
| QP | qpdf WASM, ISC and Apache-2.0 | 460 KB | All three | Input and output both in memory |
| PF | PDFium WASM, MIT and PDFium notices | 2.1 MB | All three | Input and output both in memory |
| TS | Tesseract.js, Apache-2.0 | About 1.5 MB, plus 2.0 MB English or 0.7 MB Arabic | All three | One page at a time |
| XL | ExcelJS, MIT | 270 KB | Chromium | Low for normal tables |
| DW | docx, MIT | 96 KB | Chromium | Low |
| DP | docx-preview, Apache-2.0 | 51 KB | All three | Low |

"All three" means Playwright's Chromium, Firefox and WebKit on Windows. Safari and real phones are not tested. Every row must pass the [QA plan](PDF-CENTER-QA-PLAN.md) on real devices.

**Acceptance rules for every service:** no document data leaves the browser, clear errors for broken and encrypted files, cancel works, download has the right name (including Arabic), WCAG 2.2 AA, and works at 320 px wide.

## Summary

| Class | Count | Services |
| --- | --- | --- |
| E | 9 | Merge, Organise, Rotate, Delete, Extract, Add text, Draw and annotate (highlight only), Sign (visible), Reader (preview only) |
| F | 14 | Split, Resize, N-up, Booklet, Page numbers, Watermark, PDF to images, PDF to ZIP, Images to PDF, TXT to PDF, Protect, Unlock, PDF info, Edit metadata |
| L | 16 | Crop, Edit PDF, Add images, Fill forms, Flatten, PDF to Word, PDF to Excel, PDF to text, HTML to PDF, XML to PDF, Image to text, Compress, OCR, Searchable PDF, Remove metadata, Redaction |
| X | 3 | Word to PDF, Excel to PDF, Greyscale |
| N | 4 | PDF to PowerPoint, PowerPoint to PDF, Word to JPG, PowerPoint to JPG |

"F" means the method is sound. It does not mean built or fully tested.

## Organise

| Service | Class | In Darma now | Library (alternative) | Limits and fidelity | Arabic | Effort | Needs | Proof | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Merge | E | Yes, PDF Studio | PL (QP) | Bookmarks, form behaviour and digital signatures are lost | Kept | S | Core | Done | P1, link to Studio |
| Split | F | Partly: export selected | PL + ZP (QP) | Several files need a ZIP | Kept. File names need the fix | S | Core, ZIP | Partial | P1 |
| Organise pages | E | Yes | PL | As merge | Kept | None | None | Done | P1, link |
| Rotate | E | Yes | PL | None known | Kept | None | None | Done | P1, link |
| Crop | L | No | PL (PF to remove content) | Normal crop only hides content | Kept | M | Page view | Done | P2 |
| Delete pages | E | Yes | PL | New file does not include removed pages | Kept | None | None | Done | P1, link |
| Extract pages | E | Yes | PL | As merge | Kept | None | None | Done | P1, link |
| Resize pages | F | No | PL | Links and form areas may move | Kept | S | Core | To do | P2 |
| N-up | F | No | PL | Links and forms are lost. Rotation must be handled | Kept. Needs right-to-left page order | M | Core | Partial | P3 |
| Booklet | F | No | PL | As N-up. Needs clear printing help | Needs right-side binding for Arabic | M | N-up | To do | P3 |

| Service | Proof still needed | Accepted when |
| --- | --- | --- |
| Merge, Organise, Rotate, Delete, Extract | None. Keep regression tests | Existing PDF Studio suite passes. Page order, size and rotation match when read back |
| Split | ZIP with 100 or more files | Every page appears once, by range, every N pages or one per page |
| Crop | Rotated and mixed pages. Removing hidden content | Preview matches output within 1 point. The page says whether hidden content remains |
| Resize | Mixed and rotated pages | Output size is exact. Content is centred and not stretched |
| N-up | Rotated pages, right-to-left order | Every page is upright and in the chosen order |
| Booklet | A printed, folded test in both directions | Pages read in order when folded |

## Edit and productivity

| Service | Class | In Darma now | Library (alternative) | Limits and fidelity | Arabic | Effort | Needs | Proof | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Edit PDF | L | Partly | PL + TX (PF) | Adds to a page. **Cannot change existing text.** Must not be named or described as if it can | Added text works | L | Studio | Done for adding | P2 |
| Add text | E | Yes | TX | Two typefaces, no bold | Works. Some readers copy mixed text imperfectly | None | None | Done | P1, link |
| Draw and annotate | E | Highlight only | PL | Marks are drawn on the page, not editable comments | Not applicable | M for drawing | Studio | Partial | P2 |
| Add images | L | Only as signature | PL | PNG and JPG. Others are converted first | Not applicable | S | Studio | Partial | P2 |
| Sign | E | Yes, a picture | PL | **Not a digital signature.** Proves nothing about identity | Typed names work | None | None | Done | P1, link |
| Fill forms | L | No | PL + TX (PF) | No XFA forms or form scripts. Older forms vary | **Fails with the default font.** Needs our font | L | Text writer | Partial | P2 |
| Flatten | L | No | PL (PF) | Form fields tested. Comments not tested | Depends on form text | M | Forms | Partial | P2 |
| Page numbers | F | No | PL + TX | None known | Western or Arabic digits | S | Text writer | To do | P2 |
| Watermark | F | No | PL + TX | Can be removed by others. Say so | Text shaping already works | S | Text writer | To do | P2 |
| Reader | E | Preview only | PJ | Browsers already have good readers | Search has limits | M | Page view | Partial | P4 |

| Service | Proof still needed | Accepted when |
| --- | --- | --- |
| Edit PDF | None for adding. Changing existing text is out of scope | Page explains what can and cannot be changed before a file is chosen |
| Add text, Sign | None | Existing suite passes |
| Draw and annotate | Pen, touch and keyboard alternative | Drawing matches the preview. There is a way to use the tool without drawing |
| Add images | Rotated and transparent photos | Position within 1 point. Photo location data is not copied in |
| Fill forms | Arabic, long text, radio buttons, 10 real public forms | Values look right in Acrobat, Preview and Chrome |
| Flatten | Comments and signature fields | No fields remain. Page looks the same |
| Page numbers | Mixed and rotated pages | Right number, right place, upright on every page |
| Watermark | Transparency in other readers | Same on all chosen pages. Text underneath can still be selected |
| Reader | Screen reader check | Keyboard use, zoom to 400%, search |

A cryptographic digital signature uses a certificate to show who signed and whether the file changed. It is a different service, it often needs an outside time or trust service, and it is **not planned**.

## Convert from PDF

| Service | Class | In Darma now | Library (alternative) | Limits and fidelity | Arabic | Effort | Needs | Proof | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PDF to images | F | No | PJ (PF) | Text becomes a picture. Very large pages need a lower resolution | Displays correctly | S | Core | Done | **P1, first PR** |
| PDF to Word | L | No | PJ + DW | Simple text only. Columns, tables, pictures and design are not kept | One-column text worked | L | Text extraction | Partial | P3, beta |
| PDF to Excel | L | No | PJ + XL | Tables only. Merged and wrapped cells need checking by the person | Not tested | L | Text extraction | Partial | P3 |
| PDF to PowerPoint | N | No | PJ + pptxgenjs | Only page pictures are reliable. Those are not editable slides | Picture only | M | None | Not run | Not planned |
| PDF to text | L | No | PJ | Column order can be wrong. Scans have no text | Good for our own files. Others vary | S | Core | Done | P2 |
| PDF to ZIP | F | No | ZP | Packaging, not a conversion | Needs Arabic file names | S | Images or Split | Done | P1, as an option |

| Service | Proof still needed | Accepted when |
| --- | --- | --- |
| PDF to images | A3 at 300 dpi, real phones | Page count, order and pixel size are exact. 100 pages without the page freezing |
| PDF to Word | 20 varied files opened in Word and LibreOffice, columns, Arabic | Named "text to Word". At least 98% of text correct in one-column files. Warns about columns and scans |
| PDF to Excel | 20 varied tables, Arabic | Person sees and corrects the table before download. At least 95% of cells right in lined tables |
| PDF to text | Files made by Word, InDesign and browsers | Text matches at least 98% in one-column files. Scans get a clear message that leads to OCR |
| PDF to ZIP | 300 entries | Opens in Windows, macOS and phone file apps |

## Convert to PDF

| Service | Class | In Darma now | Library (alternative) | Limits and fidelity | Arabic | Effort | Needs | Proof | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Images to PDF | F | No | PL | HEIC works only where the browser can open it | File names only | S | Core | Partial | P1 |
| Word to PDF | X | No | DP + browser print (LibreOffice WASM) | **Page breaks differ from Word.** Fonts are replaced | Looks right. Copied text was reversed | L | Clean HTML | Partial | P4 |
| Excel to PDF | X | No | XL + PL + TX | Simple grid only. No charts or print layout | Needs right-to-left sheets | L | Text writer | To do | P4 |
| PowerPoint to PDF | N | No | pptx-preview (LibreOffice WASM) | Preview library lost text without an error | Displayed in one of two decks | L | None | Done, failed | Not planned |
| TXT to PDF | F | No | PL + TX | Characters missing from our fonts must be reported | Text writer already works | S | Text writer | Partial | P2 |
| HTML to PDF | L | No | Browser print | Pasted or uploaded HTML only. **A web address cannot be fetched.** Uses the print window | Same copying problem as Word | M | dompurify update | To do | P4 |
| XML to PDF | L | No | As TXT | Prints formatted source. No styling | Text writer works | S | TXT | To do | P4, as an option in TXT |

| Service | Proof still needed | Accepted when |
| --- | --- | --- |
| Images to PDF | Photo rotation, HEIC, 50 photos on a phone | Order, rotation and margins are right. Location data is removed |
| Word to PDF | 20 real layouts compared with Word. LibreOffice size and quality | Page count matches Word in 18 of 20 files. If not, do not ship |
| Excel to PDF | Wide sheets, dates, currencies, Arabic | No cut-off cells. Repeated headings |
| TXT to PDF | 1 MB file, mixed languages, encodings | Text read back matches the input |
| HTML to PDF | Hostile HTML | No script runs and no outside request is made |
| XML to PDF | External entity and expansion attacks | No outside file is loaded |

## Other conversions

| Service | Class | In Darma now | Library (alternative) | Limits and fidelity | Arabic | Effort | Needs | Proof | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Word to JPG | N | No | DP + canvas | All Word to PDF problems, and the text is lost | Not tested | L | Word to PDF | Not run | Not planned |
| PowerPoint to JPG | N | No | pptx-preview | As PowerPoint to PDF | Unreliable | L | None | Done, failed | Not planned |
| Image to text | L | No | TS | Handwriting and poor photos fail. First use downloads 2 to 4 MB | 0 to 1.6% errors on clean test pages | M | OCR worker | Done | P2 |

| Service | Proof still needed | Accepted when |
| --- | --- | --- |
| Image to text | 40 varied images, real phones | At least 95% of characters right on clean printed scans in both languages. Person can edit before copying |

## Optimise and security

| Service | Class | In Darma now | Library (alternative) | Limits and fidelity | Arabic | Effort | Needs | Proof | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Compress | L | No | PL + canvas (QP for repacking) | Images only. 0% on text files | Text unchanged | M | Core | Done for JPEG | P1 |
| OCR | L | No | TS | About 1 to 4 s per page on a desktop | As Image to text | M | OCR worker | Done | P2 |
| Searchable PDF | L | No | TS + TX | **Do not use Tesseract's PDF output** | Works with our text writer | L | OCR | Done in pdf.js | P2 |
| Protect | F | No | QP (PF) | A lost password cannot be recovered. Restrictions on printing are advisory | Kept. Arabic passwords not tested | S | WASM worker | Done | P2 |
| Unlock | F | No | QP | Needs the correct password. No guessing. Files with only restrictions need the owner password | Kept | S | Protect | Done | P2 |
| Remove metadata | L | No | PL | Page content, pictures and comments can still identify people | Not applicable | S | Core | Partial | P2 |
| Edit metadata | F | No | PL | Two places must match (Info and XMP) | Needs testing | S | Info | To do | P3 |
| PDF info | F | No | PJ | Read only | Displays correctly | S | Core | Partial | P2 |
| Greyscale | X | No | PJ + PL | Simple method turns pages into pictures and loses text | Text lost | M | Core | To do | P4 |
| Redaction | L | No | PF + PL (page picture) | Needs clean-up after PDFium. Pictures grow | Works on our Arabic file | L | WASM worker, page view | Done for basics | P3, high care |

| Service | Proof still needed | Accepted when |
| --- | --- | --- |
| Compress | PNG, transparent, CMYK and shared images | Never returns a larger file. Shows real sizes. Text is unchanged |
| OCR | Real scans, phones, 50 pages | Page progress, cancel within 1 s, results kept if one page fails |
| Searchable PDF | Acrobat, Preview, Chrome and Edge | Looks identical. Phrase search works in all four, in both languages |
| Protect | Arabic and long passwords | Acrobat, Preview and Chrome ask for the password. AES-256 confirmed |
| Unlock | Older encryption types | Wrong password gives a clear message and no file |
| Remove metadata | XMP, picture data, attachments | Test marker not found anywhere in the file |
| Edit metadata | Arabic values | Same values in pdf.js and Acrobat |
| PDF info | Unusual files | Correct for every file in the test set |
| Greyscale | Changing colours without pictures | Text can still be selected. If not, do not ship |
| Redaction | Forms, comments, hidden layers, split text, reused parts, older versions inside a file, outside review | Test marker cannot be found by any method in the QA plan. **One failure blocks release** |

## Why some services are not recommended

- **PDF to PowerPoint, PowerPoint to PDF and the JPG versions:** the only reliable output is a picture of each page. Calling that editable would mislead people. *Instead:* PDF to images, which people can place on slides.
- **Word to PDF:** Word, Google Docs, LibreOffice and phones already export PDFs with correct pages. *Instead:* a short help section on how to do that, and an experiment later.
- **Editing existing text:** fonts in a PDF often contain only the letters used, so changes can break the text. *Instead:* cover and add, clearly described, or redaction for sensitive text.
