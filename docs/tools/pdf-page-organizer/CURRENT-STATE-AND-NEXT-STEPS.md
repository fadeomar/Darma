# PDF Studio: current state and next steps

Date: 2026-12-24. Branch: `feat/pdf-studio-v1`, with `main` merged in at `508ab52`. Visible name: PDF Studio (previously PDF Page Organizer). Tool id and URL unchanged: `/tools/pdf-page-organizer`.

## State

Release candidate, approved on 2026-12-24. In review as a pull request. **Not merged or deployed**. Feature work has stopped.

- Merge, reorder, rotate, duplicate, remove and export pages. Undo for page changes.
- Page editor: highlight, added text (Latin and Arabic, written as real PDF text) and visible signature.
- Unsaved-changes protection for reload, close, links, site search and browser Back.
- Release evidence and screenshots: [RELEASE-REPORT.md](release-v1/RELEASE-REPORT.md).

## Unsaved-changes rules

"Changed" means leaving would lose work. It is not changed when:

- nothing is open, or one file is open exactly as it was added;
- the arrangement matches the last download that contained every page in order.

Exporting some of the pages does not count. Edits after a download count again. Text still being typed counts. Nothing is written to browser storage.

Code: `unsavedChanges.ts`, `useLeaveGuard.ts`, `LeaveDialog.tsx`, `src/lib/navigationGuard.ts`. Any new `router.push` reachable from this page must go through `guardedNavigation`.

## Known limitations

- Reload and close show the browser's own message. Mobile browsers may show nothing, and browsers can block it if the person has not interacted with the page.
- A started download cannot be confirmed. The tool treats it as done.
- 50 MB and 300 pages per workspace.
- After Back and "Discard changes and leave", the browser may ask once more if the previous page was opened by a full page load.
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

1. Done on 2026-12-24: `main` merged in (Next.js 16.5.3). Typecheck, lint and production build pass. Two of 2146 tests failed, neither caused by this work: `src/app/elements/[slug]/page.test.ts` also fails without it, and one Minesweeper test fails now and then.
2. Use the pull request's Vercel Preview for final QA.
3. Release QA on 2026-12-24 fixed four problems: a mark on one copy of a duplicated page also appeared on the other copy, page buttons had a name that did not match their visible text (WCAG 2.5.3), the error list lost its list structure (WCAG 1.3.1), and some actions dropped keyboard focus out of the editor, which stopped the undo and redo shortcuts. It also made the signature drawing box visible on phones without scrolling, and made the Text tool on phones say when fonts are loading or have failed.
4. Still to do by hand: a real iPhone and Android phone (warnings, download, keyboard over the text field, signature drawing), Safari, and Arabic copy and search in Acrobat.
5. Still to do by hand: a screen reader check. Automated axe checks for WCAG 2.2 A and AA pass in light and dark mode at desktop and 375 px width, but they cannot cover everything.
6. Merge and deploy only after approval.

## Deferred to V1.1 (not blocking V1)

- Load shaping code and fonts when the Text tool is first used, not when the editor opens (about 340 KB of code gzip, plus 823 KB of fonts before compression).
- Page-level Redo.
- Spacing and punctuation differences when some readers extract mixed Arabic text.
