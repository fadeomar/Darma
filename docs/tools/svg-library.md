# SVG Library — initial catalog and contribution workflow

Route: /tools/svg-library. This is an independent, repository-backed Tools gallery inspired by Darma's CSS Loaders catalog. No database, external runtime APIs, or new dependencies.

## First batch
- 182 distinct SVG assets: Flowbite Illustrations (40), Microsoft Fluent Emoji (44), Hero Patterns (11), Sam Herbert SVG Loaders (12), Meteocons older fork (20), Kitbitz (23), Open Doodles via Luna's React port (32).
- 150 original SVG files unchanged; 32 Open Doodles components exported at their source default ink/accent colors by converting JSX SVG attributes into standard SVG attributes. Source blob SHA refers to upstream component, not the emitted file; asset SHA-256 refers to the exact emitted file.
- 32 separate nonanimated preview SVGs (not counted as distinct artwork). Preview derivation removes SMIL elements; weather preview elements that would otherwise be hidden at the base state are made visible. Original exports remain untouched.
- License notices live in public/svg-library/licenses. Hero Patterns requires CC BY 4.0 attribution. Open Doodles original art is CC0; Luna's MIT port notice is retained. Kitbitz artwork is CC0 per its source license.
- Individual popularity and demand have not been measured. Existing 25 teaching examples are not yet imported; their source and dependencies need item-level review. Standalone charts, orbit systems and wave motion are high-priority next content areas.

## Adding another batch
1. Choose distinct, community-designed artwork with a license that permits redistribution. Record creator, exact upstream URL/ref and blob SHA. Avoid counting variants or duplicate bytes.
2. Check original XML and all references; reject scripts, event handlers, external resource references, foreignObject and other active content. Do not directly insert arbitrary SVG into the page DOM. Add exact source notice.
3. Put the original SVG under public/svg-library/<collection>/<slug>.svg and fill the catalog entry in src/app/tools/svg-library/catalog.json. The catalog stores SHA-256, bytes, techniques, category, source and license. For animated assets add a separately checked static preview and mark animated.
4. Run node scripts/svg-library/audit.mjs. Inspect a contact sheet and test motion, search, filters, local favorites, copy/download and keyboard/mobile in a browser. Run normal repository typecheck/lint/build once after changes; use CI for the merged application.
5. Keep the public registry entry and route stable. No bucket, DB, account or external iframe is required.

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
