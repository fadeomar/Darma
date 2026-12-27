# PDF Center: SEO strategy

Date: 26 December 2026. Agreed direction. We do not promise rankings or indexing dates.

## 1. Existing pages and conflicts

Checked on production on 26 December 2026:

| Address | State | Action |
| --- | --- | --- |
| `/tools/pdf-page-organizer` | Live. Title "PDF Studio: Merge, Sign & Organize PDFs" | Keep the address. It is the page for merge, reorder and extract |
| `/tools/category/pdf` | **Live and indexable**, title "Pdf Tools". Made automatically from tool tags | **Would compete with the hub.** Redirect to `/tools/pdf-center` permanently when the hub ships |
| `/tools/category/merge`, `sign`, `extract`, `reorder` and `documents` | Live and indexable. Also made from tags | Redirect to the hub in the same PR |
| `/tools/pdf-center`, `/tools/merge-pdf`, `/tools/compress-pdf`, `/tools/pdf-to-images` | 404 | Free to use |
| `/tools/pdf-studio` | 404 | Leave. Do not add a second address for PDF Studio |

Every new tag creates an indexable category page. New PDF tools must use existing tags only: `pdf`, `documents` and `image`. Otherwise each PR adds thin pages.

### Redirect review, 26 December 2026

| Question | Answer |
| --- | --- |
| Do Darma pages link to `/tools/category/pdf`? | No. Category links are made from main and secondary categories, not tags |
| Is it in the sitemap? | No. No category page is |
| Canonical and robots | Points to itself. `index, follow` |
| Same content as the hub? | Yes: a list of PDF tools |
| Do other pages compete? | Yes. `merge`, `sign`, `extract`, `reorder` and `documents` are made the same way |

Decision: in PR 2, together with the hub and not before,

1. add permanent redirects in `next.config.ts` from the six addresses to `/tools/pdf-center`,
2. remove the `merge`, `sign`, `extract` and `reorder` tags from PDF Studio. They stay as keywords, so search still finds it,
3. add the hub to the sitemap, with a canonical to itself,
4. test that each old address gives one 308 to a page that returns 200, and that `npm run seo:pages` passes.

A redirect before the hub exists would lead to a missing page.

## 2. Addresses

Darma keeps tools flat under `/tools/`, and the tool check expects the folder name to match the tool id.

| Address | Page | When |
| --- | --- | --- |
| `/tools/pdf-to-images` | PDF to JPG or PNG, with ZIP | PR 1 |
| `/tools/pdf-center` | Hub | PR 2 |
| `/tools/images-to-pdf` | JPG or PNG to PDF | PR 3 |
| `/tools/compress-pdf` | Compress | PR 4 |
| `/tools/split-pdf` | Split | PR 5 |
| `/tools/pdf-page-numbers`, `/tools/watermark-pdf` | Two pages, one engine | PR 6 |
| `/tools/pdf-metadata` | View, edit and remove details | PR 7 |
| `/tools/fill-pdf-form` | Fill and flatten | PR 8 |
| `/tools/crop-pdf` | Crop and resize | PR 9 |
| `/tools/pdf-to-text`, `/tools/text-to-pdf` | Text | PR 12 |
| `/tools/protect-pdf`, `/tools/unlock-pdf` | Passwords | PR 13 |
| `/tools/image-to-text`, `/tools/ocr-pdf` | OCR | PR 14 and 15 |
| `/tools/redact-pdf` | Redaction | PR 16 |
| `/tools/pdf-to-excel`, `/tools/pdf-to-word` | Conversions with limits | PR 17 and 18 |
| `/tools/pdf-n-up` | Several pages per sheet, and booklet | PR 10 |

`pdf-center` must be added to `KNOWN_NON_TOOL_FOLDERS` in `scripts/check-tools-registry.ts`, because the hub is not a tool.

### Pages we will not make

Merge, rotate, delete, extract, reorder, add text, highlight and sign **do not get their own pages at first**. They would all open the same workspace with nearly the same text. The hub and the PDF Studio page cover them.

Make a separate page only if both are true:

1. Search Console shows people reaching PDF Studio or the hub with that need.
2. The page has its own simpler interface, not only different words.

Merge is the likeliest first case. Until then, merging stays in the PDF Studio title.

## 3. What people are looking for

**Assumption:** we have no search volume data. These needs come from the brief and from the tools other sites offer.

| Need | Page | Must answer on the page |
| --- | --- | --- |
| Make a PDF small enough to send | Compress | How much smaller, and what changes |
| Send photos as one document | Images to PDF | Order, size, and whether photo location is removed |
| Put a page into slides or a form | PDF to images | Which format and quality to choose |
| Copy text from a scan | OCR | Which languages, how accurate |
| Lock a file before sending | Protect | What a password does and does not do |
| Hide private details | Redact | Why a black box is not enough |
| Avoid uploading private files | Hub and every tool | How to check this yourself |

Large established sites already serve these searches. Darma's honest difference is local processing, no account and Arabic support. Lead with those.

## 4. Titles and descriptions

Darma adds "| Darma Tools" to titles. Each must be unique.

| Page | Title | Description |
| --- | --- | --- |
| Hub | Free PDF Tools That Run in Your Browser | Compress, convert, split and organise PDFs without uploading them. Free, with no account and no watermark. |
| PDF to images | PDF to JPG or PNG, One Page or All | Turn PDF pages into JPG or PNG images in your browser. Choose pages and quality, then download them separately or as a ZIP. |
| Images to PDF | JPG and PNG to PDF in Your Order | Put photos and scans into one PDF. Set the order, page size and margins. Your images are not uploaded. |
| Compress | Compress a PDF and See the Difference | Make scans and photo-heavy PDFs smaller in your browser. Compare pages before you download. Text stays sharp. |
| Split | Split a PDF by Page Range | Split a PDF into several files by range, every few pages, or one file per page. Runs on your device. |

Add these to `toolSearchCopy.ts`. The rest are written in the PR that builds each tool.

PR 130 changed the PDF Studio title to "PDF Studio: Merge, Sign & Organize PDFs". It fits this plan and does not need another change.

## 5. Page content

Each page needs, in visible text:

1. What the tool does, and what it does not do.
2. Steps, if they are not obvious from the page.
3. Real limits, with numbers from our tests.
4. One worked example using a sample file.
5. How the file is handled.
6. Two to four links to related tools or guides.

Rules:

- Write it for that tool. If a paragraph fits every tool, link to the hub instead.
- No hidden text and no lists of keywords.
- Do not quote our OCR or compression test numbers as promises.
- No page before the tool works.

## 6. Technical setup

| Item | Approach |
| --- | --- |
| Metadata and canonical | `buildToolMetadata`. Already gives each tool its own canonical address |
| Hub metadata | Own `Metadata` in `/tools/pdf-center/page.tsx` with a self canonical |
| Sitemap | Tools join automatically when `visibility: public`, `status: ready` and `completion: 100`. Add the hub to `STATIC_ROUTES` with a real date |
| Dates | Update `toolLastModified.json` when the page really changes |
| Sharing image | `/tool-social/<id>` for tools. The hub needs its own, or the default |
| Category redirects | Permanent, in `next.config.ts`. See section 1 |
| Card preview | Every tool needs a unique entry in `tool-previews/registry.ts`, or tests fail |
| Checks | `npm run check:tools` and `npm run seo:pages` in every PR |

### Structured data

| Type | Use |
| --- | --- |
| `WebApplication` | Yes. `buildToolJsonLd` already does this |
| `BreadcrumbList` | Yes, if the page shows the same path: Tools, PDF tools, tool name |
| `CollectionPage` | Yes, on the hub, listing live tools |
| `FAQPage`, `HowTo` | **No.** Google no longer shows [FAQ](https://developers.google.com/search/updates) or [how-to](https://developers.google.com/search/blog/2023/08/howto-faq-changes) results |
| Ratings | No. We have no real reviews |

## 7. Internal links

- Main Tools page links to the hub.
- Hub links to each tool and to PDF Studio.
- Each tool links back to the hub, and to two to four tools that are a real next step.
- PDF Studio links to the hub, Compress and Split.
- Image Converter and Image Compressor link to Images to PDF. Text Cleaner links to PDF to text.
- One useful guide could follow later: "How to hide private information in a PDF". Publish it only after redaction ships.

## 8. Arabic

Follow `docs/seo/MULTILINGUAL_ROLLOUT.md`: no machine-translated pages and no `hreflang` until reviewed Arabic pages exist. PDF tools are a good candidate for a first Arabic set, because the tools already handle Arabic files. This is a separate decision.

## 9. Speed

| Measure | Target |
| --- | --- |
| Largest Contentful Paint | 2.5 s or less |
| Interaction to Next Paint | 200 ms or less |
| Cumulative Layout Shift | 0.1 or less. Reserve space for the file area and result |
| Extra first-load code per tool | No PDF engine before a file is chosen |

PDF Studio already loads its engines only when a file is added. We measured about 1.1 MB in total on first load of the live page, before any file. Most of that is shared by the whole site, so it should be looked at separately.

## 10. Measuring

- Note Search Console figures for `/tools/pdf-page-organizer` and `/tools/category/pdf` before PR 1.
- Compare about 28 days after the hub ships.
- Look at which searches reach each page, then decide on new pages.
- No new tracking in the tools.
