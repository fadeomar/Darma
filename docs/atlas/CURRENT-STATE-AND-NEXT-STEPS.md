# Tech Atlas: current state and next steps

Updated: 25 December 2026.

## State

- Pull requests 120, 121 and 122 are merged and live. Production was checked at `f97af29` on 25 December 2026: 38 new, updated and listing pages were correct, 122 internal links worked, and saved resources behaved as expected.
- Interactive learning is on the branch `feat/atlas-interactive-learning`, which starts from `f97af29`. It is open for review as a pull request.

## Workstreams

| Workstream | State |
|---|---|
| A. Resource recovery and saved resources | Live. See [RESOURCE-RECOVERY.md](RESOURCE-RECOVERY.md) |
| B. Content from the package | First batch live. The 3 drafts that were on hold are written on the current branch. See [CONTENT-REVIEW-V15.md](CONTENT-REVIEW-V15.md) |
| C. Interactive learning | Built and tested on the current branch. See [INTERACTIVE-LEARNING.md](INTERACTIVE-LEARNING.md) |
| D. SEO release checks | Checked by hand for each batch. Still to do: an automatic check of built pages, and Search Console data |

## Where things are

| Thing | Place |
|---|---|
| Technology content | `src/features/technologies/content/` |
| Technology rules and tests | `src/features/technologies/schema.ts` and `technologies.test.ts` |
| Guides and comparisons | `src/features/editorial/editorial-pages.json` |
| Resource corrections | `src/features/resources/resource-overrides.json`, then `npm run resources:build` |
| Recovery decisions | `src/features/resources/resource-preservation.json` |
| Saved resource lookup | `src/features/resources/lib/savedResources.ts` |
| Interactive labs | `src/features/learning-labs/` |
| Link check results | `docs/atlas/resource-link-evidence.json` |
| Inventory and backlog | `docs/atlas/atlas-inventory.json` and `atlas-backlog.json` |

## Next

1. Review the interactive learning pull request.
2. Ask a second person to review all pages that say "Sources checked", starting with authentication, MCP, RAG, safe retries and accessibility.
3. On another day, run `npm run resources:links` for the 10 links that could not be reached or have a certificate error.
4. Open by hand the 25 links that refuse automated checks, and the NoCoffee extension page.
5. Review the content of the 307 resources marked `review-needed`. All have a link result, but publisher, price and level are mostly unknown.
6. Turn the built-page checks into a script (workstream D).
7. Submit the sitemap, then compare search data after about 28 days.

## Good to know

- One unit test fails on `main`: `elements/[slug]/page.test.ts`.
- Search entries are sent with every page. Keep them short.
- Changing a resource's domain changes its id, which breaks saved resources. Use `idDomain` in the overrides to keep it.
- An archived resource needs a record in `resource-preservation.json`, or the tests fail.
- Next review of the technology pages falls due from the dates in each entry. `npm run atlas:inventory` lists any that are late.
