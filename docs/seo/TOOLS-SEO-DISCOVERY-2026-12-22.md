# Tools SEO – publication and discovery checkpoint (2026-12-22)

Base: main at ef768b8a3e65a752f1dab0e914376e375cfdbe52; baseline: DARMA-TOOLS-SEO-AUDIT-2026-12-21.md and associated JSON evidence (21 Dec). Local production build served over HTTP. No production deployment or Google indexing claim.

## Changes
- `ToolDirectoryLinks.tsx` adds a visible alphabetical index of every fully ready public tool. Native hrefs, no prefetch or artwork; the existing directory controls and Load more remain unchanged.
- `domain/publication.ts` gates discovery/search, collections and related tools on public + ready + 100%. Shared metadata issues explicit noindex, follow to unfinished/unlisted tools; CSP remains unlisted (not approved for release).
- Registry check enforces publication readiness and href consistency. Removed an invalid related link to CSP; set explicit fallback pin ranks preserving the previous alphabetical order after pinned cards. Added task-related links to image, CSS and word tools.
- `scripts/seo/check-tool-pages.ts` verifies HTTP HTML, discovery, canonical, robots, sitemap, JSON-LD and image requests, and records per-tool evidence. Run `node --import tsx scripts/seo/check-tool-pages.ts http://localhost:3000 /tmp/tools-seo.json` against a running build. Publication discrepancies exit nonzero; metadata warnings remain for subsequent scope.

## Before / local rendered after
| Metric | Baseline | After |
| --- | ---: | ---: |
| Registered / public | 72 / 71 | 72 / 71 |
| HTTP 200 (public) | 71 | 71 |
| Initial HTML discovery | 18 | 71 |
| Sitemap | 71 | 71 |
| Indexable public | 71 | 71 |
| Unlisted indexable | 1 | 0 |
| Correct canonical | 63 | 63 |
| Single valid WebApplication | 60 | 60 |
| Valid OG images | 4 (present) | 4 |
| Valid Twitter images | 10 (present) | 10 |
| Free offers | 1 | 1 |
| One H1 | 69 | 69 |
| Unique titles and descriptions | 71 each | 71 each |

The accompanying CSV contains all 72 rows; HTTP-only evidence does not establish functional smoke tests, editorial review or real indexing.

## Tests
- npm ci, typecheck, lint (0 errors; 80 warnings), seo:authority, production build: successful. Build had warnings about absent database credentials, dynamic font requests and miniPaint bundle size. The generated miniPaint bundle is excluded from this change.
- Original npm check:tools fails to create tsx IPC in this environment; equivalent node --import tsx scripts/check-tools-registry.ts passed 72 / 71. Baseline had eight missing pins and a link to unlisted CSP, now fixed.
- Vitest: 2061 passed, 1 failed. The independent baseline checkout reproduces the same elements/[slug]/page.test.ts failure (fixture missing field used by relations.normalize). No change made outside this scope.
- Local HTTP audit: 71 public pages and CSP verified including canonical and metadata above; all publication assertions passed.
- Browser smoke blocked: system chromium launcher has no actual executable; no local browser functional or visual claim.

## Next
Technical SEO, miniPaint accessible information, schema, social images, editorial review, precise lastmod, performance and browser regression are pending. Search Console validation pending. No merge or deployment.
