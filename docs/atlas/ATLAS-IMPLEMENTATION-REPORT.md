# Tech Atlas implementation report

Date: 24 December 2026. Branch: `feat/atlas-content-expansion`, from `main` at 508ab52. Committed locally. Not pushed or deployed.

## Before and after

| Measure | Before | After |
|---|---:|---:|
| Technology entries | 0 | 20 |
| Comparisons | 8 | 13 |
| Guides | 8 | 11 |
| Glossary terms | 74 | 94 |
| Resources visitors can see | 400 | 339 |
| Resources with filler descriptions | 67 | 0 |
| Entries in the inventory | none kept | 595 |

- Existing entries audited: 547.
- Resource links corrected: 11. Dead or replaced resources archived: 61.
- Official links corrected in existing pages: 38 places.
- Existing pages enriched: 9 guides and comparisons, plus every career, path and glossary term that now links to a technology.
- New content cites 102 different sources. All opened successfully, some on a second try.
- Code examples: 21, of which 15 were run.

## Decisions to check in review

1. **Archiving hides resources.** The 59 dead links failed two automated checks, by returning "not found" or having no working domain. The governance rules ask for human review, so please scan the archived list. To restore one, remove its `review` block in `resource-overrides.json` and run `npm run resources:build`. A visitor who saved an archived resource now sees it under "Saved, but no longer available", with alternatives. See [RESOURCE-RECOVERY.md](RESOURCE-RECOVERY.md).
2. **New pages say "Sources checked".** No second person has reviewed them. The editorial policy page now explains this label.
3. **Two shared components changed.** The section menu has stronger contrast, and the figures strip in page headers can be reached by keyboard. Tools and games use these too.

## Problems found and fixed along the way

- New technologies were missing from site search. A new test caught this.
- Correcting two framework links made them merge with newer records, which would have removed two sources from React vs Vue vs Angular. A new test now covers this.
- One example claimed the wrong output. It was rewritten and run again.

## Checks

| Check | Result |
|---|---|
| Type check | Passed |
| Lint | No errors in changed files. 14 existing errors in `scripts/content/compare-explorer-read-sources.ts` |
| Unit tests | All pass except 3 that already failed before this work (below) |
| Atlas audits | Passed. 8 warnings for new pages waiting for review |
| Production build | Passed, with a placeholder database address |
| Page crawl | 99 pages and 1,048 internal links, no faults |
| Browser test | 14 pages in light and dark at 1280 and 390 pixels wide, and in light at 320. No sideways overflow and no script errors |
| Accessibility scan (axe, WCAG 2.2 A and AA) | One fault left: two header controls have names that do not match their visible text, across the whole site |
| Interaction | Search, category filter, copy button, and opening an answer by keyboard all work |

### Tests that already failed on main

- `tool-previews/registry.test.ts`: the PDF page organiser has no preview.
- `toolMetadata.test.ts`: the PDF page organiser has no search description.
- `elements/[slug]/page.test.ts`: one Explore route fails.

### Not done

- Docker, Kubernetes, MongoDB, Next.js, REST and Playwright examples were not all run. Docker was not running. Each says so on its page.
- No screen reader test, and no test on a real phone, in Safari or in Firefox. An automated scan finds only some accessibility faults.
- No Core Web Vitals, Search Console or Analytics.
- The app preview pane could only open the main folder, so an automated Chrome test started the build and closed it afterwards.
- Links to 13 resources could not be confirmed either way.
