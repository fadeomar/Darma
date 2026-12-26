# PDF Studio: current state and next steps

Date: 2026-12-26. V1 and the post-release fixes are live. The new entry screen is on `feat/pdf-studio-discoverability-ux`. Visible name: PDF Studio (previously PDF Page Organizer). Tool id and URL unchanged: `/tools/pdf-page-organizer`.

## State

V1 (PR 115) and the fixes in [PR 123](https://github.com/fadeomar/Darma/pull/123) are merged and in production. See [the QA report](post-release-qa/PDF-STUDIO-POST-RELEASE-QA.md).

The entry screen, task cards and help are **not merged**. See [the discoverability report](discoverability-ux/DISCOVERABILITY-UX.md).

- Merge, reorder, rotate, duplicate, remove and export pages. Undo for page changes.
- Page editor: highlight, added text (Latin and Arabic, written as real PDF text) and visible signature.
- Unsaved-changes protection for reload, close, links, site search and browser Back.
- Release evidence and screenshots: [RELEASE-REPORT.md](release-v1/RELEASE-REPORT.md).

## Unsaved-changes rules

"Changed" means leaving would lose work. It is not changed when:

- nothing is open, or one file is open exactly as it was added;
- the arrangement matches the last download that contained every page in order.

Exporting some of the pages does not count. Edits after a download count again. Text still being typed counts, and so does a signature waiting to be placed. Asking about leaving never changes the page or closes the editor. A download from the warning includes unapplied text without applying it. Nothing is written to browser storage.

Code: `unsavedChanges.ts`, `useLeaveGuard.ts`, `LeaveDialog.tsx`, `src/lib/navigationGuard.ts`. Any new `router.push` reachable from this page must go through `guardedNavigation`.

## Known limitations

- Reload and close show the browser's own message. Mobile browsers may show nothing, and browsers can block it if the person has not interacted with the page.
- A started download cannot be confirmed. The tool treats it as done.
- 50 MB and 300 pages per workspace.
- Encrypted PDFs are rejected, including ones that only restrict printing or editing.
- No page-level Redo. Redo exists for marks while the editor is open.
- Existing text in a PDF cannot be edited. Highlights do not select the text underneath.
- Characters missing from the bundled fonts turn that text block into a picture.
- Works offline for export once files are added (and, for text, once the editor has loaded fonts). The page itself cannot be opened or reloaded offline.

### Arabic text extraction

The page looks as it did in the editor. What a reader copies or searches depends on the reader.

| Check | pdf.js (automated tests) | Xpdf `pdftotext` 4.00 |
| --- | --- | --- |
| Arabic words, full alphabet, brackets | as typed | as typed |
| Arabic with marks and an Arabic comma | as typed | comma moves across the space |
| Arabic with digits or English | as typed | spaces move at the boundary |

Copied text was also checked in the Chrome and Edge viewers on 2026-12-24 with eight sample lines. Edge kept the words in order but dropped one line break. Chrome turned brackets round in Arabic text, and Chrome and pdf.js swapped the words either side of an email address in an Arabic sentence.

Not checked: Acrobat, Apple Preview, screen readers. We do not add a hidden duplicate text layer or change the visual layout to suit one reader.

## Dependencies

| Package | Version | Licence | Why |
| --- | --- | --- | --- |
| harfbuzzjs | 1.6.4 | MIT | Joins and positions Arabic letters |
| fontkit | 2.0.4 | MIT | Reads and subsets fonts so only used glyphs are embedded |
| bidi-js | 1.1.0 | MIT | Orders mixed right-to-left and left-to-right text |
| Noto Sans, Noto Sans Arabic | bundled | SIL OFL 1.1 (licence files in `public/fonts/pdf/`) | Same glyphs on screen and in the file |

Transitive packages are MIT, Apache-2.0 or 0BSD. `@types/fontkit` is for development only.

## Next steps

1. Review and merge the entry screen pull request.
2. After it is live, run `QA_ORIGIN=<url> npm run qa:pdf-studio` against production.
3. Optional, by hand: a real iPhone and Android phone, a screen reader, and Arabic copy and search in Acrobat.

## Deferred to V1.1 (not blocking V1)

- Load shaping code and fonts when the Text tool is first used, not when the editor opens (about 340 KB of code gzip, plus 823 KB of fonts before compression).
- Page-level Redo.
- Spacing and punctuation differences when some readers extract mixed Arabic text.
