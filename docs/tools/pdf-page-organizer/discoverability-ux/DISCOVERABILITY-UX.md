# PDF Studio: entry screen and task guidance, 2026-12-26

Branch `feat/pdf-studio-discoverability-ux`. URL, tool id and the export engine are unchanged.

## What people saw before

A large header with four labels, an empty Files column and a drop area whose main button sat outside it. The nine things the tool can do were in one sentence. Help was three dense paragraphs. See [desktop](before-desktop.jpg) and [phone](before-mobile.jpg).

## What changed

| Area | Now |
| --- | --- |
| Header | Title, one sentence, Tools link and favourites. This is an opt-in `headerSize="minimal"` on `ToolPage`; no other tool uses it |
| Upload | One main button inside the drop area, samples, limits and privacy. The Files column appears once a file is open |
| Tasks | Nine cards beside the upload area on desktop, below it on phones |
| Drag and drop | Files can be dropped anywhere on the page. Ready and rejected states. A missed drop no longer makes the browser open the PDF and lose the workspace |
| Workspace | One compact help row: a task list, the next step and, for editor tasks, one button |
| Help | 15 guides, three ways to sign, everyday uses, privacy and limits, 13 questions. All in the server HTML |

Images: [desktop](after-desktop.jpg), [phone](after-mobile.jpg), [tablet](after-tablet.jpg), [dark desktop](after-desktop-dark.jpg), [dark phone](after-mobile-dark.jpg), [workspace](after-workspace-desktop.jpg), [phone workspace](after-workspace-mobile.jpg), [full page](after-desktop-full.jpg).

## How a task works

1. A card opens the file picker and remembers the task in memory.
2. If the files open, the workspace shows the steps for that task and moves focus there. If none open, the task is kept for the next try. If the person cancels, it is forgotten.
3. Merge, reorder, rotate, extract, remove and duplicate point to the existing buttons. Nothing runs by itself.
4. Sign, Add text and Highlight need one selected page. The button then opens the existing editor at that tool. It never guesses a page in a longer document.
5. With files already open, choosing a task only changes the help. It never replaces files or changes pages.

## Design decisions

- **Upload and cards side by side.** At 1280 by 720 all nine cards fit on the first screen. A stacked layout showed one row at most.
- **Help before limits.** The brief suggested limits first. The size limit and privacy message are already in the upload area, so the guides come first and the full limits follow.
- **No FAQ structured data.** We left it out to keep the change small. The questions are ordinary page content. `featureList` was added to the existing structured data.
- **Card order is an assumption.** We have no usage data. Merge, sign and extract come first because we expect them to be the most common.

Code: `pdfTasks.ts` (the one list of tasks), `EntryScreen.tsx`, `TaskGuide.tsx`, `useFileDrop.ts`, `StartTaskButton.tsx`, `PdfStudioGuide.tsx`.

## Results

| Check | Result |
| --- | --- |
| Browser suite, local production build | Chromium 72 of 72: the 44 existing cases and 28 new ones (`PDF-020` to `PDF-028`) |
| Firefox and WebKit | **Not run.** The browsers for this Playwright version are not installed on the machine used |
| Unit tests | 2389 of 2391 passed. Minesweeper then passed when rerun alone. `src/app/elements/[slug]/page.test.ts` still fails, and was already recorded as failing on `main` |
| Typecheck, lint, tool registry, production build | Pass, no new lint warnings |
| Automated accessibility (axe, WCAG A and AA) | No issues in the entry screen, open guides, rejected drop and existing states, light and dark |
| SEO page check, whole site | 0 errors. No warnings for this page |
| Privacy | No request other than GET, and none with a file name, during import and download |

Existing cases changed in three places only: the name of the first button (twice) and a page-card selector that would now also match the lists in the help.

### Page weight

| | Before | After |
| --- | --- | --- |
| JavaScript, uncompressed | 2,559,753 bytes | 2,572,638 bytes (+0.5%) |
| HTML, gzip | 18.8 KB | 29.8 KB |

The PDF engine and fonts still load only when a file is opened. No images or dependencies were added to the page.

## Limits of this evidence

- Phones and tablets were emulated. No real device and no screen reader was used.
- Drag and drop was tested with synthetic browser events, not a file dragged from the desktop.
- Automated accessibility checks do not prove WCAG conformance.
- No one outside the project has tried the new screen. Whether people find tasks faster is still an assumption. Five short sessions with people new to the tool would test it.
- Some browsers do not say what kind of file is being dragged. The rejected state then appears only after the drop, as an error message.
