# PDF Center: UX plan

Date: 26 December 2026. Proposal only. No designs have been tested with people.

## 1. Who it is for

People who need to finish a document task: applying for something, sending evidence, sharing a report, or filling in a form. Many use a phone, a shared computer or a slow connection. Some are stressed or worried about private papers.

What matters most: Can I do it? Is it safe? Did it work?

These are assumptions based on the project brief. Check them with 5 people before the hub ships, including at least one Arabic speaker, one screen reader user and two people on phones. Use sample files, never their own documents.

## 2. Principles

1. **One page, one job, one main button.**
2. **Say where the work happens** before a file is chosen.
3. **Say the limits first**, not in an error.
4. **Show the result** before the download: size, pages and what changed.
5. **Be honest.** If a result may be imperfect, say so before starting.
6. **Keep the original safe.** The tool always makes a new file.

## 3. Hub page: `/tools/pdf-center`

Top to bottom:

1. Heading "PDF Center" and one sentence: "Free tools that work in your browser. Your files are not uploaded."
2. Search box: "What do you need to do?" It filters the list and understands everyday words, for example "smaller" finds Compress and "join" finds Merge.
3. Tools in groups, each with a short description.
4. PDF Studio, for work that needs several steps.
5. "How this works" and limits.

| Group | Tools when built |
| --- | --- |
| Organise pages | Merge, reorder, rotate, delete and extract (PDF Studio), Split, Crop and resize, Several pages per sheet |
| Edit and sign | PDF Studio, Fill a form, Page numbers, Watermark |
| Convert | PDF to images, Images to PDF, Text to PDF, PDF to text, Tables to Excel |
| Scan and read | Image to text, Make a scan searchable |
| Protect and clean | Compress, Add a password, Unlock, Details and metadata, Redact |

- Show only tools that work. No "coming soon" cards.
- No upload box on the hub at first. The reference site has one, but it then has to ask what the person wants. Reconsider it after launch.
- Reuse `ToolGrid`, `ToolContentCard`, `RecentToolsRail`, `Badge` and `EmptyState`.
- No search results: "No tool matches that. Try another word or see all PDF tools."

## 4. Tool page

Use the existing `ToolPage` and `single-utility` layout.

| State | What people see |
| --- | --- |
| Start | "Choose a PDF" button. "or drop it here" on larger screens. Limits and "Runs on your device" beside it. "Try a sample file" link |
| Checking | "Opening your file" |
| Ready | File name, pages, size, Remove. Then settings with sensible defaults. One main button named after the task |
| Working | What is happening, "Page 3 of 12", and Cancel |
| Done | Heading "Your file is ready", details, Download, "Start again" and up to three useful next steps |
| Problem | What happened and what to do. The file and settings stay |

Details:

- First use of a large engine: "This needs a one-time download of about 2 MB." Show the size before starting.
- After Compress makes no difference: "This file is already small. We kept your original." No download of a larger file.
- Download names come from the source, such as `report-compressed.pdf`. Arabic names are kept.
- No request for a name before work starts. People can change it at the end.
- Next steps carry no file across at first. Passing the file between tools is useful, but it needs shared memory and is deferred.

### Settings by tool

| Tool | Settings | Default |
| --- | --- | --- |
| PDF to images | JPG or PNG, quality, pages, one ZIP | JPG, 150 dpi, all pages |
| Images to PDF | Order, page size, margin | A4, small margin, upright |
| Compress | Smaller, Balanced, Best quality, with a before and after view | Balanced |
| Split | By ranges, every N pages, one per page | By ranges |
| Page numbers | Place, start number, digits, skip first page | Bottom centre, 1 |
| Watermark | Text, strength, angle | Light, diagonal |
| Protect | Password twice, show password | None |
| OCR | Language, pages | From the browser language, changeable |

## 5. PDF Studio

- Address, name and features stay the same. Since PR 130 it opens with nine task cards. The hub should link to those tasks, not repeat their help.
- Link to it from Merge, Rotate and similar entries, with a short line on what to do there.
- Later: images and drawing in the editor (PR 11).
- Redaction gets its own mode with its own colour, wording and review step. It must not sit beside Highlight.

## 6. Wording

| Use | Avoid |
| --- | --- |
| Visible signature. "This is a picture of your signature. It does not prove who signed." | "Digital signature", "legally binding" |
| Add text and marks | "Edit PDF" without explaining the limits |
| Text to Word (beta). "Copies the text. The layout will change." | "Perfect Word conversion" |
| Your file is not uploaded | "100% secure", "military-grade" |
| Reduce picture quality to make the file smaller | "Lossless" |

## 7. Accessibility

WCAG 2.2 AA is the minimum for the first release of every tool.

| Need | How |
| --- | --- |
| Keyboard | Everything works without a mouse. Reordering has Earlier and Later buttons, as in PDF Studio |
| Dragging (2.5.7) | Every drag action has a button alternative |
| Target size (2.5.8) | At least 24 by 24 px. Darma uses 44 px for main actions |
| Focus | Moves to the result heading when a job ends. Never hidden behind fixed bars (2.4.11) |
| Status (4.1.3) | Progress announced at 25% steps, not for every page |
| Errors (3.3.1, 3.3.3) | In text, next to the control, linked to it |
| Drawing | Typed or uploaded signature as an alternative. Already exists |
| Passwords (3.3.8) | Paste and password managers allowed |
| Zoom | Works at 400% and 320 px without sideways scrolling, except the page preview |
| Movement | Respect reduced-motion settings |

**Output matters too.** Rebuilding a PDF can remove its tags, which screen readers use. We have not measured this. Each tool must say if it removes tags, headings or links. Offering text from the PDF is a useful alternative.

## 8. Arabic and right to left

- Interface text is English at first, following the existing multilingual plan. Fields for names and text use `dir="auto"`.
- Page grids for Arabic documents need a "Right to left" order choice for N-up and booklets.
- Mixed text, such as an Arabic file name with `.pdf`, must be isolated so the ending does not jump.
- OCR language is always visible. Arabic with English together needs its own test.
- Arabic interface pages come later, after review by a fluent speaker.

## 9. Phones

- One column. Main button is easy to reach, and fixed bars never cover content.
- Do not mention dragging on touch screens.
- Settings open in place, not in a pop-up.
- Warn before a large engine download. Do not start one automatically.
- Save to Files works differently on iPhone. Test the download step on a real device.
- If the browser reloads because memory ran out, the page returns to the start. We cannot save the file, so explain the lower limit first.

## 10. Dark mode

Use existing colour tokens. Page previews stay white, because they show the real page. Add a border so the edge is clear. Never show a warning by colour alone.

## 11. How we will know it works

Before the hub ships, five people try three tasks with sample files:

1. Make this file small enough to email (under 2 MB).
2. Turn these three photos into one PDF.
3. Find out whether your file was sent anywhere.

Pass: at least 4 of 5 finish each task without help, and all 5 answer the third correctly.
