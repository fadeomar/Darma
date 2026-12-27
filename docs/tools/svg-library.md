# SVG Library — initial catalog and contribution workflow

Route: /tools/svg-library. This is an independent, repository-backed Tools gallery inspired by Darma's CSS Loaders catalog. No database, external runtime APIs, or new dependencies.

## First batch
- 182 distinct SVG assets: Flowbite Illustrations (40), Microsoft Fluent Emoji (44), Hero Patterns (11), Sam Herbert SVG Loaders (12), Meteocons older fork (20), Kitbitz (23), Open Doodles via Luna's React port (32).
- 150 original SVG files unchanged; 32 Open Doodles components exported at their source default ink/accent colors by converting JSX SVG attributes into standard SVG attributes. Source blob SHA refers to upstream component, not the emitted file; asset SHA-256 refers to the exact emitted file.
- 32 separate nonanimated preview SVGs (not counted as distinct artwork). Preview derivation removes SMIL elements; weather preview elements that would otherwise be hidden at the base state are made visible. Original exports remain untouched.
- License notices live in public/svg-library/licenses. Hero Patterns requires CC BY 4.0 attribution. Open Doodles original art is CC0; Luna's MIT port notice is retained. Kitbitz artwork is CC0 per its source license.
- Individual popularity and demand have not been measured. Existing 25 teaching examples are not yet imported; their source and dependencies need item-level review. Standalone charts, orbit systems and wave motion are high-priority next content areas.

## Adding another batch

| Command | What it does |
| --- | --- |
| `npm run svg-library:discover` | Lists every source with its licence and status, and checks each record against the licence policy. Add `-- --online` to see newer versions |
| `npm run svg-library:import -- --plan=scripts/svg-library/batches/batch-11.json` | Imports what the plan asks for. Add `--dry-run` to preview it, or `--only=maki,temaki` for some sources |
| `npm run svg-library:validate` | Audits all files, records, licences, IDs and filters |
| `npm run svg-library:dedupe` | Looks for repeated artwork in the whole catalog |
| `npm run svg-library:build` | Writes `catalog/index.json` again |

1. Copy the latest plan in `scripts/svg-library/batches/`, change the batch number and set the limits.
2. Preview it with `--dry-run --report=preview.json` and read the titles and categories.
3. Run it. Each source is saved when it is finished, so a run that stops can be started again and carries on. A finished plan adds nothing.
4. Update `TOTAL` and the latest batch number in `scripts/svg-library/audit.mjs`, then run `npm run svg-library:validate`.
5. Look at the new items, then run `npm run qa:svg-library` once against a production build.

### Adding a source

Read the licence file itself. The licence field on npm or Iconify can be out of date: both still call Remix Icon Apache-2.0, though it moved to its own licence in January 2026.

Add a record to `source-manifest.json`. Active sources need an accepted licence (`license-policy.mjs`), a pinned commit or an npm version with its integrity hash, and a licence notice. Record a refused source too, as `paused` or `excluded` with the reason. Then add its name and style to `COLLECTIONS` in `taxonomy.mjs`.

Four adapters exist in `scripts/svg-library/adapters/`: Git repositories, npm packages with SVG files, Iconify packages, and Pattern Monster. A source with its own category or tag files also needs a reader in `metadata.mjs`.

### What the importer refuses

- Unsafe, malformed or empty SVGs, files above the size limit, and drawings that show nothing.
- Artwork the library already has: the same file, source, ID or shapes, or a drawing that looks the same at 24 by 24 pixels.
- A second item for the same subject in the same look. A line icon and a colour drawing of a car are different looks. Two line icons of a car are not.
- Brand logos, product names, film and game characters, weapons and violent subjects, through the `excludeNames` lists.

## Catalog files

- `src/app/tools/svg-library/catalog/<collection>.json` holds the full records and is the source of truth. The gallery loads one of these files when a visitor opens an item from that collection.
- `src/app/tools/svg-library/catalog/index.json` is generated. It holds only what listing, search and filters need. Do not edit it by hand.
- The page itself carries the first 24 items and the filter counts. The browser loads the index after that.
- Items from batch 11 on also record `licenseUrl`, `sourceVersion`, `importedAt`, `provenance` and, for CC BY, the credit line to use.
- The gallery files Heroicons by subject. Their older records keep the category they were imported with, and the index builder replaces it.
- `assetSha256` is the hash of the file we serve. For items from batch 10 on, `rawSourceSha256` is the hash of the upstream file before comments and spacing were removed.
- IDs never change, because saved favorites use them. New IDs follow `<source>-<variant>-<name>`.

## Initial validation
182 source/converted SVGs passed XML parsing, static safety checks, unique asset integrity and static render with librsvg. Contact sheets reviewed; dark backgrounds provided for white loaders. Browser runtime and full Next.js typecheck/build were not run locally because the current environment lacks a usable checkout, dependencies and Chromium binary. Review via PR CI and a preview before merge. No production deployment in this task.

## Roadmap
Expand toward 1,000 curated distinct elements in small batches. Prioritize original creative experiments, data visualization, geometry, waves, gradients and learning examples. Dedicated lesson pages, color editing, React exports and shareable per-item URLs are future enhancements, not claimed as implemented in this first version.

## Expansion 2 (stacked on the first library PR)
- 231 additional standalone SVG elements: 150 Pattern Monster repeatable tiles, 61 Line MD animated icons, 20 Gravity UI product illustrations. Total: 413 elements, including 93 motion assets. Static alternatives are not counted as assets.
- Sources are pinned to the upstream content revision; MIT license texts retained. Pattern Monster assets use the existing source path geometry and the default light palette with an equivalent intrinsic-scale/viewBox export. Line MD and Gravity UI exports preserve original bytes. Line MD still previews use frozen final values where applicable; they are not additional artwork.
- Gallery adds category counts, collection filtering, new-additions filter, newest/title/featured sorting, cross-collection featured mix, local favorites, and explicit no-registration messaging. Static explicit hex fill/stroke/stop-color values may be customized and copied or downloaded. Original download stays available. No arbitrary SVG injection, server-side editor, external runtime requests or new dependencies.
- Verification: 231 expansion assets rendered using librsvg (zero empty/failed renders); all five contact sheets inspected; repository catalog audit covers original/new entries, unique hashes, safe markup, license notice, collection/sort/search, and constrained recoloring. Browser interaction and full build require repository CI/preview.
- Next: prioritize true SVG data charts, orbital/scientific illustrations, gradients, animated wave experiments and reviewed lessons, not more pattern variants for their own sake. Research backlog includes MIT 70 Free Data Charts; these examples are HTML/JS and should enter a separate sandboxed interactive-demonstration type after runtime review, never be counted as standalone SVG files. Existing 25 teaching examples need individual source verification. Individual popularity, traffic and human-only authorship have not been verified.

## Expansion 3 (standalone data charts and illustrations)

- 134 additional distinct SVGs: 54 Vega-Lite static charts and 80 Kitbitz objects, food, plants, seasonal, space, transport, interiors and city illustrations. Total 547, including 93 motion assets. Source SVG bytes unchanged; the 54 original chart specifications are supporting files, not counted as extra SVG artwork.
- Vega-Lite source pinned at 64c38b5a350b63b0817b214baec57c5cc278156d; BSD-3-Clause notice retained. Only specifications with inline values, generated sequences or no external data URL admitted. Direct source and locally downloadable JSON specification preserve data and encoding; no runtime chart generator, scripts, or network dependency. Static chart previews are not interactive charts.
- Kitbitz source pinned at c67532ddf21cef61827de203344282cc9c2cecae, existing CC0 license notice retained. Original source art only, no extra color variants added for quantity. Rejected source with active link markup, exact duplicate chart and seven near-duplicates/less useful candidates after visual review.
- New additions now always filter to the newest catalog batch; older IDs and saved favorites unchanged. Chart details show example context and download/view original specification.
- Local validation: `node scripts/svg-library/audit.mjs --batch=3` (all 134 newly added SVGs and 54 specs; global catalog uniqueness and filter checks). Full audit without the flag remains available in a complete checkout. All 141 initial candidates rendered with librsvg, zero blank or failed; five contact sheets reviewed, then final curation reduced to 134. No full local Next.js dependency checkout or interactive browser validation; use preview CI before merging.
- Next: further diversify motion, geometric artwork, gradients, educational SVG examples and scenes. Do not import source code requiring script execution or unverified licensing into the standalone SVG gallery. No external chart data, popularity measurements or human-authorship claims.

## Expansion 4 (learning references and open examples)

- 11 additional SVGs: one animated owl extracted from the MIT-licensed `pure-svg-animation` HTML example, plus 10 standalone MDN interactive-example assets under CC0-1.0. Total: 1,194 unique SVG assets, including 94 motion assets. Batch 5 adds 16 Heroicons outline icons, Batch 6 adds 120 more, and Batch 7 adds 500 Heroicons outline/solid icons, all under the MIT license.
- The owl keeps its animated source as the downloadable asset and uses a separately generated static preview with SMIL elements removed. The HTML and JavaScript wrapper were not imported. The MDN files were normalized only to remove XML declarations where needed; artwork bytes otherwise remain source-derived.
- Each new item records its upstream URL, pinned blob SHA, asset hash, creator, license notice and adaptation note. The detail view adds a learning cue and search now indexes the learning topic. No source code execution, external SVG references or new runtime dependency was added.
- Validation: `node scripts/svg-library/audit.mjs --batch=4` passed for all 11 files, including XML safety, unique hashes, license availability, static preview integrity and filter behavior. All 11 assets rendered successfully with librsvg and were reviewed in a contact sheet. Full Next.js build and browser interaction remain CI/preview checks.

## Expansion 8 (Tabler Icons)

- 500 standalone, 24px outline icons across 24 topics, bringing the catalog to 1,694 SVGs. The batch excludes direct Heroicons name matches and uses one outline file per selected subject. Browse it under UI icons, the Tabler Icons collection, or New additions.
- The originals are vendored from Tabler Icons at `169bd1f5f60ebfd2db9c9f74b8eb0f10fd860621`. Each entry in `src/app/tools/svg-library/catalog-tabler.json` records the upstream file and blob SHA, local file hash, creator, MIT notice and searchable topic tags.

## Expansion 9 (Bioicons)

- Adds 500 SVGs across animals, anatomy, plants, cells, laboratory equipment, scientific data illustrations and safety signs. Browse them under Science & education, Bioicons or New additions.
- The source files are pinned to Bioicons revision `30f1dd71314bf99d22668318769e5f91834660ee`. Each entry in `src/app/tools/svg-library/catalog-bioicons.json` records the creator, upstream SVG link and blob SHA, local file hash, and the original CC0 or CC BY 4.0 notice. Keep attribution and identify edits when reusing CC BY 4.0 files.
- Optimized files are marked in the asset details. The import was checked for standalone SVG markup, nonblank rendering and distinct rendered assets. Optimizations were compared against the source render and reverted where the difference exceeded the selected tolerance.

## Expansion 10 (import pipeline, Tabler, Lucide and Phosphor)

- 500 icons, bringing the catalog from 2,194 to 2,694: 170 from Tabler Icons (100 outline, 70 filled), 160 from Lucide (outline) and 170 from Phosphor (100 outline, 70 filled). They cover 20 categories and 500 different subjects.
- Pinned revisions: Tabler Icons `169bd1f5f60ebfd2db9c9f74b8eb0f10fd860621` (MIT), Lucide `d12716834ef2abe45c351e72f023ab69b6738fe2` (ISC, or ISC + MIT for the 8 icons its licence lists as derived from Feather), Phosphor `2b75f3ad12b420c9504ef05df8d2564a28f8500e` (MIT).
- 505 candidates were duplicates of artwork already here, 500 of them the icons from expansion 8. None of the 12,292 candidate files failed the safety checks. The audit also proves that the validator refuses 29 unsafe or broken samples.
- Material Design Icons is held, not imported. Its licence says some icons keep their own licences and does not say which.
- Brand logos and product names were left out, because an icon licence does not cover trademarks.
- The three catalog files became one file per collection plus a light index. No existing record or ID changed.
- The gallery gained variant, style and license filters, search aliases, best-match order, collection and variant badges, and clearer empty and loading states.

## Expansion 11 (22 sources, 5,000 items)

Adds 2,351 items (2,694 to 5,045).

| Source and variant | Version | Candidates | Imported | Duplicates | Rejected | Not chosen by rule |
| --- | --- | --- | --- | --- | --- | --- |
| svg-spinners | @iconify-json/svg-spinners@1.2.4 | 46 | 30 | 5 | 11 | 0 |
| meteocons | @meteocons/svg@0.1.0 | 475 | 130 | 26 | 0 | 236 |
| line-md | @iconify-json/line-md@1.2.16 | 1218 | 22 | 14 | 0 | 1182 |
| pattern-monster | 803e30bfde106cf094581aabfc80ced2062c5ab7 | 330 | 117 | 147 | 3 | 63 |
| flowbite | 8e5c17ff01b9f1a31bc3ad1c18d0d8a439eb4b81 | 54 | 11 | 34 | 8 | 1 |
| kitbitz | c67532ddf21cef61827de203344282cc9c2cecae | 2056 | 187 | 66 | 290 | 1513 |
| iconito | @iconify-json/iconito@1.2.0 | 120 | 70 | 0 | 0 | 3 |
| fluent-emoji | @iconify-json/fluent-emoji-flat@1.2.6 | 3139 | 340 | 2 | 3 | 1751 |
| streamline-freehand | @iconify-json/streamline-freehand-color@1.2.2 | 1000 | 180 | 0 | 0 | 70 |
| streamline-kameleon | @iconify-json/streamline-kameleon-color@1.2.3 | 600 | 144 | 0 | 0 | 456 |
| streamline-stickies | @iconify-json/streamline-stickies-color@1.2.2 | 200 | 70 | 0 | 0 | 123 |
| streamline-ultimate | @iconify-json/streamline-ultimate-color@1.2.2 | 998 | 120 | 0 | 0 | 165 |
| fluent-color | @iconify-json/fluent-color@1.2.21 | 890 | 40 | 1 | 0 | 745 |
| carbon-pictograms | @carbon/pictograms@12.90.0 | 1584 | 200 | 0 | 0 | 319 |
| healthicons filled | healthicons@3.1.0 | 776 | 160 | 0 | 0 | 346 |
| maki filled | @mapbox/maki@8.2.0 | 215 | 50 | 0 | 0 | 73 |
| temaki filled | @rapideditor/temaki@5.13.0 | 557 | 100 | 0 | 0 | 110 |
| game-icons filled | 82d948812bfe3f269ef8f731dcdb07b08160edc4 | 3451 | 130 | 0 | 0 | 3001 |
| bootstrap-icons outline | bootstrap-icons@1.13.2 | 2078 | 60 | 1 | 0 | 1360 |
| iconoir outline | iconoir@7.12.2 | 1383 | 60 | 0 | 0 | 486 |
| octicons outline | @primer/octicons@19.44.0 | 788 | 30 | 0 | 0 | 613 |
| material-symbols outline | @material-symbols/svg-400@0.51.0 | 7898 | 100 | 0 | 0 | 7299 |

| Licence | Items |
| --- | --- |
| Apache-2.0 | 300 |
| CC BY 3.0 | 130 |
| CC BY 4.0 | 514 |
| CC0-1.0 | 497 |
| MIT | 910 |

| Category | Items |
| --- | --- |
| Abstract & decorative | 87 |
| Accessibility | 29 |
| Animals | 54 |
| Animated icons | 22 |
| Commerce & finance | 137 |
| Communication | 82 |
| Data visualization | 37 |
| Development & technology | 100 |
| Files & documents | 98 |
| Food & drink | 178 |
| Health & medicine | 89 |
| Illustrations | 11 |
| Interior & furniture | 50 |
| Loaders | 30 |
| Maps & infrastructure | 184 |
| Media | 98 |
| Objects & transport | 90 |
| Patterns | 117 |
| People & emotions | 129 |
| Plants & nature | 82 |
| Science & education | 88 |
| Space & science fiction | 13 |
| Sports & games | 53 |
| Transport & travel | 133 |
| UI states | 109 |
| Weather | 208 |
| Winter & holidays | 43 |

| Collection | Items |
| --- | --- |
| bootstrap-icons | 60 |
| carbon-pictograms | 200 |
| flowbite | 11 |
| fluent-color | 40 |
| fluent-emoji | 340 |
| game-icons | 130 |
| healthicons | 160 |
| iconito | 70 |
| iconoir | 60 |
| kitbitz | 187 |
| line-md | 22 |
| maki | 50 |
| material-symbols | 100 |
| meteocons | 130 |
| octicons | 30 |
| pattern-monster | 117 |
| streamline-freehand | 180 |
| streamline-kameleon | 144 |
| streamline-stickies | 70 |
| streamline-ultimate | 120 |
| svg-spinners | 30 |
| temaki | 100 |

| Variant | Items |
| --- | --- |
| filled | 440 |
| outline | 250 |
| none | 1661 |

| Style | Items |
| --- | --- |
| colour | 914 |
| hand-drawn | 180 |
| illustration | 198 |
| line | 450 |
| motion | 52 |
| pattern | 117 |
| solid | 440 |

| Reason for rejection | Files |
| --- | --- |
| larger than 30000 bytes | 289 |
| draws nothing visible | 12 |
| invalid path data | 11 |
| larger than 20000 bytes | 2 |
| larger than 150000 bytes | 1 |

Items that need a credit line: 644

| Source not imported | Status | Reason |
| --- | --- | --- |
| Material Design Icons (Pictogrammers) | paused | The LICENSE says some icons are redistributed under their respective licences, and neither it nor meta.json says which icons those are. Do not import until the licence of each icon can be shown. |
| Remix Icon | excluded | Moved to its own custom licence in January 2026. npm and Iconify still describe it as Apache-2.0. |
| Noto Emoji | paused | The README says most images are Apache-2.0 without naming the exceptions. |
| Flat Color Icons | paused | The licence file offers MIT or a custom licence in informal wording and does not include the MIT text. |
| OpenMoji | paused | Share-alike also covers edited copies. The library lets people recolour and download an SVG, and that download carries no licence notice. |
| Simple Icons | excluded | Every item is a brand logo. CC0 does not cover trademarks. |
| SVG Repo | paused | Each collection has its own licence, and there is no versioned download to pin. The original publisher of a set is a better source. |
| Weather Icons | paused | The font licence is not on the list of accepted licences. Meteocons covers the same subjects. |
| css.gg | excluded | The repository now uses its own licence agreement. Iconify still describes the icons as MIT. |

### Known limits

- The importer picks subjects by rule, and some titles come straight from file names. Nobody has read all of them, or measured what people look for.
- Data visualization grew least. Most open chart examples use data with no clear licence.
- The library has no logo category, because an icon licence does not cover trademarks.
- Health Icons includes medical and anatomical subjects.
- The 500 Tabler icons from batch 8 are still under UI icons.
- Three Bioicons colour variants repeat the shape of a fourth.
- `public/svg-library` is now about 64 MB, most of it from before batch 10.
