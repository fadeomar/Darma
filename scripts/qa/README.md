# Browser QA

Use an isolated local server and the public Explore JSON source.

```bash
npm ci
npx playwright install chromium
EXPLORER_CONTENT_SOURCE=json npm run dev -- --hostname 127.0.0.1 --port 3100
```

Run from the repository root in a second terminal with access to that server.

```bash
QA_OUTPUT=/tmp/darma-audit npm run qa:browser
QA_OUTPUT=/tmp/darma-regressions QA_PHASE=after npm run qa:regressions
```

The audit combines the local sitemap, filesystem routes, published Explore records and links discovered in the browser. It covers 1440 × 900 and 375 × 812 in light and dark with reduced-motion preference. The JSONL records each navigation separately. The default-state checks flag document overflow, clipped button candidates, main landmark count, console errors and automated axe violations. A flagged entry requires review. Passing these checks covers only the measured default state.

Set `QA_SITEMAP` to a saved public sitemap to supplement the local inventory. Use `QA_FILTER` or `QA_CASE` with a regular expression for focused reruns. Set `QA_ORIGIN` for another loopback port, `QA_CHROMIUM` for an installed Chromium executable, and `QA_PHASE=before` against a clean baseline server for paired evidence. The Playwright scripts exit nonzero on a failed check. The audit writes its manifest and findings to the output directory, and the regression script writes scenario screenshots and JSON results.

Run `QA_OUTPUT=/tmp/darma-primitives npm run qa:primitives` for a self-contained browser fixture of arena key ownership and short/long modal behaviors. This command starts a loopback fixture server and shuts it down on completion.

## BMI calculator

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:bmi` for the BMI calculator. It covers calculation, validation, saved results, files, privacy, layout and automated accessibility checks in Chromium, Firefox and WebKit (`npx playwright install firefox webkit`).

## Checkbox and radio focus

Run `QA_ORIGIN=http://localhost:3100 npm run qa:choice-focus` to check that native checkboxes and radio buttons show one keyboard focus ring, in light and dark themes, in Chromium, Firefox and WebKit. It works against the development server or a production build. `QA_CASE` filters by page and `QA_SHOTS=folder` saves screenshots.

## Shared focus ring

Run `QA_ORIGIN=http://localhost:3100 npm run qa:focus-ring` to check that every visible control using `shadow-[var(--focus-ring)]`, on itself or on a card around it, shows exactly one keyboard focus ring in Chromium, Firefox and WebKit. It checks a fixed list of pages in their starting state. `QA_CASE` filters by page, `QA_PAGES=/games,/tools` checks other pages and `QA_REPORT=file.json` saves what was found.

## HTML Viewer

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:html-viewer` against a production build. It covers pasting, files, samples, formatting, downloads, unsaved work, JavaScript permission, isolation, blocked network requests, full screen, layout from 320 to 1440 pixels, themes and automated accessibility checks. It starts its own local server to prove that no request leaves the preview. `QA_CHANNEL=chrome` uses an installed Chrome, `QA_CASE` filters by name and `QA_SHOTS=folder` saves screenshots.

## Delphi tools

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:delphi-tools` against a production build. It uses each of the ten tools adapted from Delphi with a valid and an invalid input, opens the files they produce, and checks layout and automated accessibility at 320 and 1440 pixels in light and dark. `QA_BROWSERS=chromium,firefox,webkit` picks engines, `QA_CASE` filters by name and `QA_OUTPUT=folder` saves downloads and screenshots.

## Endless Runner

Build and start with the test hook, then run the checks. The hook is switched off in normal builds.

```bash
NEXT_PUBLIC_RUNNER_QA=1 npm run build && npm run start -- --port 3100
QA_ORIGIN=http://127.0.0.1:3100 npm run qa:endless-runner
```

Covers starting, scoring, pausing in mid-jump, lost focus, keyboard, touch, blocked storage, missing artwork and sound, 50 retries, leaving the page, layout from 320 to 1440 pixels and sideways phones, and automated accessibility checks. It uses installed Chrome for a real graphics card (`QA_CHANNEL`). `QA_BROWSERS=firefox,webkit` works but is slow, because those draw in software. `QA_CASE` filters by name, `QA_WORKERS` sets how many run at once and `QA_SHOTS=folder` saves screenshots. Rules and fairness are covered by `endlessRunner.test.ts`.

## SVG Library

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:svg-library` against a production build. It covers what the first load requests, search and aliases, filters, pages, favorites, details, copy, download, licence and source links, a failed catalog load, layout at 320, 360, 390, 412, 768 and 1440 pixels, dark mode and automated accessibility checks. `QA_CHANNEL=chrome` uses an installed Chrome, `QA_CASE` filters by name and `QA_SHOTS=folder` saves screenshots.

## Pomodoro Timer

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:pomodoro` against a production build. Time is simulated. It covers the first screen, layout from 320 to 1440 pixels, automated accessibility checks, questions before a session ends, coming back after a reload or a long gap, two tabs, data from the previous version, damaged and blocked storage, shortcuts, Focus view, tasks, presets, history, files and alerts. `QA_BROWSERS=chromium,firefox,webkit` picks engines, `QA_CASE` filters by name and `QA_SCREENSHOTS=folder` saves screenshots. Sound is counted, not heard, so listen to it by hand.

## PDF Studio

```bash
npx playwright install chromium firefox webkit
QA_ORIGIN=http://127.0.0.1:3100 npm run qa:pdf-studio
QA_BROWSER=webkit QA_CASE='PDF-00[1-3]' npm run qa:pdf-studio
```

Uses sample documents made in the script. Covers the entry screen, task cards, drag and drop, leaving and staying, drafts, export content (read back with pdf.js and pdf-lib), phone layouts, touch, keyboard, axe, limits and offline export. Run it against a production build (`npm run build`, then `npm run start`): the development server is much slower. `QA_ORIGIN` may also be a Vercel Preview. `QA_WORKERS` sets how many cases run at once (default 4). Phone cases are browser emulation, not real devices.

## PDF tools (one-step tools)

```bash
QA_ORIGIN=http://127.0.0.1:3100 npm run qa:pdf-center
QA_BROWSER=webkit QA_CASE='IMG-output' npm run qa:pdf-center
```

Covers PDF to Images: the images and ZIP themselves (type, size, page order, colours), Arabic names, scan formats, broken and locked files, cancelling, privacy, offline use, clean-up, keyboard, axe and layouts. Uses the same settings as the PDF Studio suite and needs a production build. `fixtures/pdf-samples.json` holds small synthetic PDFs. Two cases do not run in WebKit: dropping a file, and the hostile file. Timing runs last, on its own. Phones are emulated.

`pdf-center-cases.mjs` holds the cases for the rest of the PDF tools: `NEW-` opens each finished file and checks what is in it, `EVERY-private-offline-` works without a connection and searches requests, storage and the console for the file's name and content, and `EVERY-accessible-` and `OTHER-accessible-` run axe in light at 1280 pixels and dark at 320.

Redact PDF is closed in production. To run its cases, start `npm run dev -- --port 3111` and use `QA_ORIGIN=http://localhost:3111 QA_REDACT=1 QA_CASE='^NEW-redaction-(text|pic)'`. Use `localhost`: the development server does not load fully from `127.0.0.1`.

## Time Zone Planning Studio

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:timezone` against a production build. It covers city search, clock changes, meeting suggestions, per-city hours, batch schedules, every export (files are opened and compared with the page), clipboard failure, privacy, keyboard use, search metadata, layout from 320 to 1440 pixels, themes and automated accessibility checks. `QA_BROWSER=firefox` or `webkit` runs another engine, `QA_CHROMIUM=path` uses an installed Chromium, `QA_CASE` filters by name and `QA_SHOTS=folder` saves screenshots.

## Shared copy button and warning panel

Run `QA_ORIGIN=http://127.0.0.1:3100 npm run qa:shared-feedback` against a production build after changing `CopyButton`, `WarningPanel` or their colours. It opens every tool that uses them at 320 and 1440 pixels, checks allowed and blocked copying, focus, page width and contrast in both themes, and lists the tools that show neither on first load. `QA_BROWSER` and `QA_CASE` work as above.
