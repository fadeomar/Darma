# Bundle analysis

Use Node 24 and npm 11. Run npm ci, then npm run build and npm run perf:assets.
The asset inventory reports raw and gzip sizes across all built static JS/CSS,
not per-route transfer or unused code. Set PERF_MAX_ASSET_GZIP_BYTES to a
positive integer only after establishing a baseline. No default budget is imposed.

Run npm run perf:analyze for the Next.js Turbopack analyzer (experimental).
Inspect homepage client import chains and compare against the deployed Lighthouse
report. Chunk names can change across builds. Do not infer package identity from
a hash. Compare identical routes, themes and device settings before and after.

Baseline supplied 2026-12-18: mobile Lighthouse 87, desktop 93, speed index
7.5s, potential unused JS 538 KiB and unused CSS 73 KiB. These are lab results.
CSS relocation and search payload changes are intentionally deferred until
route-level evidence and visual regression checks are available.
