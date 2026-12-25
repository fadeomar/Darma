# PDF Studio V1: release report, 2026-12-24

**Recommendation: approve as a release candidate, but do not deploy until PR #112 is merged in, checks are rerun and one iPhone and one Android phone have been tried.**

## Changed in this hardening pass

- Unsaved-changes protection with three choices: keep editing, download, or discard and leave.
- "Changes not downloaded" note next to the page count.
- Fixed: encrypted PDFs showed a generic "could not open" message. The same check is on `main`.
- Fixed: export code is now fetched when files are added, so a later dropped connection does not stop a download.
- Updated tool description, keywords, on-page help and limits.

## Results

| Check | Result |
| --- | --- |
| Typecheck | Pass |
| Lint | 0 errors, 80 warnings |
| Full tests | 2134 of 2135 pass. The failure is in `src/app/elements/[slug]/page.test.ts`, which this work does not touch. It also fails on the `chore/upgrade-next-security` worktree without this work |
| Production build | Pass (font download warnings from social-image generation) |
| PR #112 | Still open on 2026-12-24, so `main` is **not** integrated |

The build rewrites `public/minipaint/dist/` and leaves folders under `vendor/minipaint/source/`. Those were restored or removed and are not part of this change.

## Checked in the browser (desktop Chromium, sample data)

| Area | Result |
| --- | --- |
| Back, link, site search with changes | Warning shown, work kept (Back and link also on the production build) |
| Back with no changes | One press leaves |
| Rotate then Undo on one file | Warns, then stops warning |
| Export fails, then retry (failure simulated) | Message shown, work kept, retry succeeds |
| Damaged, truncated, empty, 301 pages, encrypted (test stub) | Each rejected with a reason |
| 300 blank pages | Opened in about 0.6 s, exported in about 0.4 s on this computer |
| Export with network calls blocked | Succeeded, no new requests |
| 375 px width and dark mode | No horizontal overflow in the editor or dialog |
| Keyboard | Focus starts on "Keep editing", Escape closes the warning |

Automated tests also cover marks on duplicated, moved and rotated pages, Arabic, English and mixed text, and the changed state after full downloads, later edits and partial exports.

## Download cost

| When | Added (gzip) |
| --- | --- |
| Opening the tool | about 29 KB (the whole tool's interface) |
| Adding a PDF | about 70 KB PDF library (already used before) |
| First opening the editor | about 340 KB shaping code, plus 823 KB of fonts (about 390 KB if the host compresses them) |

The last row is the weak point on slow or metered connections. It loads even if someone only wants to highlight.

## Not verified

Real phones, Safari, Firefox, screen readers, a full WCAG 2.2 AA audit, files near 50 MB, a genuinely encrypted file, whether a download was saved, and Arabic copy in Acrobat or Chrome's viewer.

## Screenshots

Sample files only.

![Leave warning, desktop](01-leave-warning-desktop.jpg)
![Leave warning, mobile](02-leave-warning-mobile.jpg)
![Editor on mobile with mixed Arabic and English text](03-editor-mobile-mixed-text.jpg)
![Workspace in dark mode](04-workspace-dark.jpg)
![Leave warning in dark mode](05-leave-warning-dark.jpg)

The screenshots were taken on the development server, so some show the Next.js issue badge. It reports a React "key" warning in the site frame, not in this tool.
