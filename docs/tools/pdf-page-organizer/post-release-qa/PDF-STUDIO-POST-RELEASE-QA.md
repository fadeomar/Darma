# PDF Studio: post-release QA fixes, 2026-12-25

Branch `fix/pdf-studio-post-release-qa`, [PR 123](https://github.com/fadeomar/Darma/pull/123).

## Root causes

- **Keep editing lost the editor.** The leave guard called a function that closed the editor before asking. It closed on every attempt to leave, whatever the person then chose. The guard no longer changes anything on the page. The warning opens on top of the editor.
- **A second, native warning after "Discard changes and leave".** The page still counted as changed while the next one loaded.
- **Unplaced signatures were not protected.** Only typed text was reported as unsaved.
- **Links within the page opened the warning.** They fire the same browser event as Back.
- **The warning could vanish but still count as open.** Browsers may skip the `cancel` event on a repeated Escape. Fixed in the shared `ModalDialog`, which now also keeps the text cursor position.
- **Empty text boxes.** They counted as marks, Duplicate could save one (which then breaks export), and Undo on one undid an earlier change instead.
- **Redo** discarded text that was still being typed.

## Findings

| ID | Priority | Finding | Status | Evidence |
| --- | --- | --- | --- | --- |
| PDF-001 | P0 | Editor context lost after Keep editing | Fixed and verified | `PDF-001-*`. Page, tool, selection, draft, cursor, zoom, scroll and undo compared over three Back cycles. [Image](01-back-from-editor.jpg) |
| PDF-002 | P0 | Navigation protection consistency | Fixed and verified | `PDF-002-*`. Back, links, logo, search, keyboard, reload, in-page links, clean workspace |
| PDF-003 | P0 | Download-before-leaving flow | Fixed and verified | `PDF-003-*`. Unapplied text is in the file and stays editable. Double click, failure and retry |
| PDF-004 | P0 | Export integrity | Already working, regression tested | `PDF-004-*`. Order, size, rotation, text, Arabic and pictures read back from the file, plus a picture comparison with the preview |
| PDF-005 | P1 | Mobile editor layout | Improved and verified | `PDF-005-*`. Opening the sheet no longer changes zoom, and the text stays visible. [Image](02-phone-text-sheet.jpg) |
| PDF-006 | P1 | Annotation selection handles | Improved and verified | `PDF-006-*`. Touch areas (24 px mouse, 32 px touch) sit outside the mark and do not overlap. [Image](03-small-mark-handles.jpg) |
| PDF-007 | P1 | Mobile preview | Improved and verified | `PDF-007-*`. Zoom is relative to each page's width, goes to 300% and has a Fit button. Reaching every edge already worked |
| PDF-008 | P1 | Organizer and export bar | Improved and verified | `PDF-008-*` at ten sizes. "Export selected (2)" and "Download all pages" side by side. Long file names no longer widen the page. [Image](04-phone-organizer.jpg) |
| PDF-009 | P1 | Annotation draft lifecycle | Fixed and verified | `PDF-009-*` |
| PDF-010 | P2 | Dark mode | Already working, regression tested | `PDF-010-*`: axe finds no WCAG A or AA issues in six states. The export bar is now opaque |
| PDF-011 | P2 | Desktop consistency | Already working, regression tested | Screenshots at 1024 to 1920 px. No layout change needed beyond the export bar |
| PDF-012 | P2 | Accessibility | Improved and verified | `PDF-012-*`. Focus trap and return, and focused cards no longer sit behind the export bar |

`PDF-*` names are cases in `scripts/qa/pdf-studio.mjs`. Images show before on the left and after on the right.

## Results

| Check | Result |
| --- | --- |
| Browser suite, local production build | Chromium 44 of 44. Firefox 43 of 43. WebKit 42 of 43 |
| Unit tests | 2 of 2234 failed, both also on `main`. One is fixed here (below). The other is `src/app/elements/[slug]/page.test.ts` |
| Typecheck, lint, tool registry | Pass (80 existing lint warnings) |
| Production build | Pass locally and on Vercel |
| Preview deployment | Builds. PDF Studio itself **not tested there**: it needs a Vercel sign-in |

The WebKit miss was a click on a page card that did not register. The same case then passed eight times in a row, so it is recorded as intermittent. One touch gesture case runs in Chromium only.

**`main` could not be deployed.** After PR 117 a test called the sitemap without waiting for it, which failed the build's type check. This branch includes the one-line fix as a separate commit.

## Limits of this evidence

- Phones were emulated. No real iPhone, Android phone or Safari was used, and no screen reader.
- Automated accessibility checks do not prove WCAG conformance.
- On Android, Back while the editor is open may close the editor first, as it does for any dialog. Work is applied, not lost.
- Browsers may let Back skip our warning if the person has not clicked or typed since the last one. The browser's own warning is then the only protection.
- We cannot tell whether a download was saved.
- The encrypted file test uses a file marked as encrypted, not one made by another program.
