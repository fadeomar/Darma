# SVG Library expansion: baseline

Taken from `main` at `6bb2f5fb` on 27 December 2026, before batch 10.

| | |
| --- | --- |
| Items | 2,194 (94 animated) in 16 collections and 21 categories |
| Latest batch | 9 (Bioicons). Batch 8 was 500 Tabler outline icons |
| Target for this batch | 2,694 (500 more) |
| Long-term target | 5,000 or more |

The brief for this work expected 1,194 items and a target of 1,694. Batches 8 and 9 had already been merged by then, so this batch adds the same 500 items on top of the real total.

## Structure

- Records: `catalog.json` (1.3 MB), `catalog-tabler.json` (0.6 MB) and `catalog-bioicons.json` (0.6 MB), all passed to the page as props.
- Files: `public/svg-library/<collection>/<name>.svg`, with licence notices in `public/svg-library/licenses/`.
- Search: every word must appear somewhere in the item's text. No aliases and no ranking.
- Pages: 24 cards at a time, with images loaded lazily.

## Limits

- Every full record was sent with the first page load.
- Batches were prepared by hand or with scripts that were not kept, so they could not be repeated.
- The audit did not run on Windows, because of how it built file paths and because Git changed line endings.

## Files that change

`src/app/tools/svg-library/`, `scripts/svg-library/`, `public/svg-library/` (additions only), `docs/tools/svg-library*`, `scripts/qa/svg-library.mjs`, `scripts/qa/README.md`, `package.json` (scripts only) and `.gitattributes`.

## Files that must not change

Existing SVG files, IDs and records, the favorites storage key, the shared code panel, other tools, the site header and footer, the database schema and dependencies.
