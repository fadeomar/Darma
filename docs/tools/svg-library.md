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
