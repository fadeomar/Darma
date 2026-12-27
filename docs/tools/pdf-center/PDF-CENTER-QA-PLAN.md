# PDF Center: QA plan

Date: 26 December 2026. This is a plan. Only the tests marked "done" in the [research document](PDF-CENTER-RESEARCH.md) have been run.

## 1. Baseline

| Check | Result on 26 December 2026 |
| --- | --- |
| PDF Studio unit tests | 44 of 44 passed at `d072f97` |
| PDF Studio on production | Opened two files and downloaded. No request during export |
| PDF Studio browser suite | Not run in this session. Last recorded run, 25 December: Chromium 44 of 44, Firefox 43 of 43, WebKit 42 of 43 |
| Full unit tests, type check, build | Not run in this session, because only documents were added |

Run the browser suite before PR 1 starts, so that later failures can be compared.

## 2. Levels

| Level | Tool | Covers |
| --- | --- | --- |
| Unit | Vitest | Ranges, names, limits, error codes, placement |
| Integration | Vitest with pdf-lib and pdf.js | Make a file, process it, read it back |
| Browser | Playwright, following `scripts/qa/pdf-studio.mjs` | Whole task, downloads, cancel, layout, axe |
| Manual | People | Real phones, screen readers, other PDF apps |

One shared browser script, `scripts/qa/pdf-center.mjs`, with cases named by tool. Reuse the fixture and download helpers from the PDF Studio script.

## 3. Browsers and devices

| Environment | When |
| --- | --- |
| Chromium, Firefox, WebKit (Playwright) | Every PR |
| 320, 390, 768, 1280 px. 400% zoom. Light and dark | Every PR |
| Real iPhone with Safari, real mid-range Android with Chrome | Before PR 4 is released, then PRs 8, 14, 15 and 16 |
| Safari on a Mac | Before PR 4 is released |
| NVDA with Firefox or Chrome, VoiceOver on iPhone | Hub, PR 1, 8 and 16 |
| Acrobat, Apple Preview, Chrome and Edge viewers | Any PR that writes text, forms, passwords or redaction |

Playwright's WebKit on Windows is not Safari. In our test it was much slower than Chromium on a 55 MB file (11.3 s against 1.6 s).

## 4. Test files

All files are made by script. **No real documents and no personal data.** Small files can be stored in the repository. Large ones are made when the tests run.

| Group | Files | Made in research |
| --- | --- | --- |
| Basic | 1 page, 2 pages, 300 pages, mixed sizes, rotated | Yes |
| Arabic | Arabic only, Arabic with numbers and English, diacritics, Arabic file name | Partly |
| Scans | English and Arabic at 110, 200 and 300 dpi, tilted, noisy | Yes |
| Scans, harder | Two languages, stamp, low contrast, photo with shadow | To do |
| Pictures | JPEG photos, PNG, transparent, CMYK, JPEG 2000, JBIG2, shared images | Partly |
| Tables | Lines, no lines, wrapped, merged, Arabic, two per page | Partly |
| Layout | Two columns, headers, footnotes, lists | Partly |
| Forms | Text, checkbox, radio, list, Arabic, required, long text | Partly |
| Passwords | Open password, restrictions only, AES-256, AES-128, RC4, Arabic password | Partly |
| Broken | Cut short, garbage, empty, wrong index, renamed image | Mostly |
| Hostile | JavaScript, form that submits, outside links, 0.6 MB expanding to 600 MB, huge page, deep nesting, hostile HTML, XML entities, ZIP bomb in DOCX | Partly |
| Private data | Test marker in text, metadata, XMP, attachment, comment, form, hidden layer, older version | Partly |
| Large | 14, 55, 111 and 208 MB | Yes |
| Tagged | A tagged, accessible PDF | To do |

The test marker is `SECRET-QZX-90817`. It has no meaning.

## 5. Checking results

Never accept "a file was downloaded" as a pass. Open the output and check it.

| Property | Check | Pass |
| --- | --- | --- |
| Opens | pdf.js, pdf-lib and qpdf `--check` | No errors |
| Pages | Count, order, size, rotation | Exact |
| Text | Compare characters with the source | Identical for page tools. 98% or more for text export |
| Appearance | Compare rendered pages | No visible change unless intended |
| Images | Width, height, type | Exact |
| ZIP | Entries, names, order | Exact, with Arabic names |
| Size after compressing | Compare | Never larger |
| Clean-up | File links and workers after the job | None left |

## 6. Privacy test, required for every tool

1. Load the page. Record all requests.
2. Choose a file named `SECRET-QZX-90817.pdf` that contains the marker.
3. Run the task and download.
4. **Pass if:** all requests are GET requests for Darma's own files, or the existing page view. The marker appears in no address, header or body. Browser storage does not contain it.
5. Load the engine, go offline, and run the task again. It must finish.
6. Search the console for the file name. It must not appear.

## 7. Redaction test, blocks release

Put the marker in every place in the "Private data" row. Redact it, then search the output:

- text from pdf.js and PDFium, and copied text from Acrobat, Preview and Chrome
- every object, after unpacking all streams, as plain text, hexadecimal and UTF-16
- raw file bytes
- Info, XMP, attachments, comments, form values, layers, bookmarks and links
- pixels inside the area, in the stored pictures
- earlier versions inside the file

Also check that text just outside the area is still there, and that a partly covered word behaves as the page says.

**One match anywhere fails the release.** An outside reviewer then repeats this with their own methods.

## 8. Hostile and broken files

| Test | Pass |
| --- | --- |
| Any broken file | Clear message within 5 s. Page still works |
| 0.6 MB expanding to 600 MB | Stopped by the 15 s limit. Cancel works within 1 s |
| JavaScript in a PDF | Not run. Not in the output |
| Hostile HTML or XML | No script, no request |
| Running out of memory | Message if the browser allows it. No false "done" |

## 9. Performance

Measured on a production build. Record the device.

| Measure | Target | Research result |
| --- | --- | --- |
| Open 14 MB, desktop | Under 2 s | 0.1 s |
| Open 50 MB, desktop | Under 5 s in Chromium and Firefox. Safari target after real tests | 0.6 s to open 55 MB in Chromium |
| 30 pages to JPG at 150 dpi | Under 5 s | 0.8 s |
| Compress 14 MB of photos | Under 10 s | 1.1 to 2.1 s |
| OCR, one page at 200 dpi, desktop | Under 6 s | 2.0 s |
| OCR on a real phone | Set after first test | Not measured |
| Page blocked at any time | Under 200 ms | Not measured |
| Cancel | Under 1 s | Our own workers can be ended at once. pdf.js took 6.3 s on a hostile file |

Limits in the interface change only when these are met on a real device.

## 10. Accessibility

Automated (axe) on every state: start, ready, working, done and error, in light and dark. Then by hand:

- Complete the task with the keyboard only.
- Focus goes to the result or the error.
- Progress is announced, but not constantly.
- Every drag has another way.
- Text and controls work at 400% zoom.
- Screen reader can choose a file, run the task and download.
- A tagged PDF: record whether tags survive, and say so on the page.

Automated checks find only some problems. They do not prove conformance.

## 11. Arabic

| Check | Pass |
| --- | --- |
| Added text | Letters join. Order is right. Reads back as typed in pdf.js |
| Copy and search in Acrobat, Preview, Chrome and Edge | Recorded. Phrase search works |
| File names | Kept in the download and inside a ZIP |
| Mixed names and numbers on screen | The file ending does not move |
| OCR | Measured separately from English |
| Forms | Arabic answers display in other readers |
| Page order | Right-to-left choice works in N-up and booklet |

A fluent Arabic reader must review the results. An error score alone is not enough.

## 12. PDF Studio regression

Every PR that touches `src/features/pdf`, the export helpers or PDF Studio runs:

```bash
npx vitest run src/app/tools/pdf-page-organizer
QA_BROWSER=chromium npm run qa:pdf-studio
QA_BROWSER=firefox npm run qa:pdf-studio
QA_BROWSER=webkit npm run qa:pdf-studio
```

Run against a production build. A test that fails and then passes is recorded, not ignored.

## 13. Before release

- [ ] All gates in the roadmap pass.
- [ ] Failures, skipped tests and untested devices are listed in the PR.
- [ ] Privacy text matches what the network test proved.
- [ ] Limits on the page match limits in the code.
- [ ] Third-party notices are up to date.
- [ ] After deployment: open the tool on production, run one sample file and repeat the network check.
