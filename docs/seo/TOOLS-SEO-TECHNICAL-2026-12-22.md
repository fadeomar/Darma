# Tools SEO technical and editorial implementation — 2026-12-22

Stacked on PR #105 (publication and discovery). Source baseline: main ef768b8a3e65a752f1dab0e914376e375cfdbe52, 21 Dec audit and evidence. No production deployment.

## Implemented
- Shared metadata now provides absolute canonical, OG and Twitter images, validated publication robots, unique task-first title and description, preserving explicit overrides. The eight manual metadata pages use the helper. 70 entries have tool-specific search copy; miniPaint and CSS Loaders keep their special metadata.
- Eleven missing WebApplication objects use the existing shared schema helper; offer, publisher, browser requirements and tool-specific image added centrally, preserving CSS Loaders @graph and miniPaint-specific fields.
- Shared PNG image route generates a distinct branded image per ready tool from its title, synopsis, tags and icon; miniPaint and CSS Loaders use existing artwork.
- Color Shades editorial H1 converted to H2; Markdown preview headings are demoted in the embedded preview only (exported Markdown/HTML unchanged).
- miniPaint About dialog uses native browser modal, Escape handling and focus return. Content is in server HTML outside the iframe and available from an explicit button. Editor runtime source untouched.
- Git non-merge route history dates for all 72 tools, maintained with `node --import tsx scripts/seo/update-tool-lastmod.ts main` from a full checkout. These dates are conservative, evidenced route-level dates from the audit baseline, not an invented blanket current date. Refresh after release when a page has changed substantively. CSS Loaders uses its generated index count in custom metadata; removed stale numeric claim from catalog.
- HTTP checks now fail hard for missing metadata, duplicate titles/descriptions, invalid JSON-LD, missing social images, missing free offer and duplicate H1. Browser smoke script covers desktop/mobile navigation and miniPaint About interaction.

## Validation checkpoint
- Registry check 72 / 71 passes, SEO authority audit passes. Typecheck and lint (0 errors) succeeded; full Vitest 2062 passed, one prior unrelated failure reproduced on original main. Updated targeted metadata, publication and Markdown tests: 11 passed.
- Build: initial miniPaint webpack completed but Prisma hit ENOSPC; cleaned generated output and redirected build artifacts to temporary filesystem. Next compile and TypeScript passed on retry; temporary path's external module symlink caused page-data collection failure, corrected locally. Final rendered validation pending.
- Playwright system browser unavailable and direct download blocked; alternative standalone Chromium installed outside repository and launch verified. Browser smoke and complete HTTP verification pending final build.
- Editorial search intent and metadata for every tool reviewed against audit. Full per-tool article examples, wording accuracy and deeper functional tests still require review; do not mark complete based on metadata alone.
- No GSC access. Search Console validation pending; not verified as indexed by Google.
