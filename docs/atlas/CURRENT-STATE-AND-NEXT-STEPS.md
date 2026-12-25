# Tech Atlas: current state and next steps

Updated: 25 December 2026.

## State

- Pull request 120 (`feat/atlas-content-expansion`, `42d2206`) is open and has no conflicts. It holds the technology pages and the first catalogue repair.
- Work on resource recovery is on the branch `feat/atlas-resource-preservation`, which starts from that commit. Its pull request is stacked on 120 and must merge after it.
- `main` has since merged pull requests 116 and 118. They change games metadata, the sitemap and the users API, not the resource catalogue. Merge `main` in and rerun the checks before release.
- The handoff package is V15. Its checksums passed, and so did its own 28 and 21 tests.

## Workstreams

| Workstream | State |
|---|---|
| A. Resource recovery and saved resources | Pull request 121, stacked on 120. See [RESOURCE-RECOVERY.md](RESOURCE-RECOVERY.md) |
| B. Content from the package (31 drafts) | All 31 reviewed. First batch written on `feat/atlas-content-batch-1`: 5 new pages and 1 expanded. See [CONTENT-REVIEW-V15.md](CONTENT-REVIEW-V15.md) |
| C. Interactive learning (8 prototypes) | Not started. Compare each with existing tools first |
| D. SEO release checks | Not started. The package validator needs real page evidence, which it does not collect |

## Where things are

| Thing | Place |
|---|---|
| Technology content | `src/features/technologies/content/` |
| Technology rules and tests | `src/features/technologies/schema.ts` and `technologies.test.ts` |
| Guides and comparisons | `src/features/editorial/editorial-pages.json` |
| Resource corrections | `src/features/resources/resource-overrides.json`, then `npm run resources:build` |
| Recovery decisions | `src/features/resources/resource-preservation.json` |
| Saved resource lookup | `src/features/resources/lib/savedResources.ts` |
| Link check results | `docs/atlas/resource-link-evidence.json` |
| Inventory and backlog | `docs/atlas/atlas-inventory.json` and `atlas-backlog.json` |

## Next

1. Review and merge 120, then the workstream A pull request.
2. Ask a second person to review the pages in 120, starting with authentication, MCP and RAG.
3. On another day, run `npm run resources:links` again for the 10 unreachable or insecure links.
4. Open the 25 links that refuse automated checks by hand.
5. Ask a second person to review the first content batch, then decide on the 3 drafts on hold.
6. After release, submit the sitemap and compare search data after about 28 days.

## Good to know

- Three unit tests failed before this work, at `42d2206`: `elements/[slug]/page.test.ts`, `tool-previews/registry.test.ts` and `toolMetadata.test.ts`.
- Search entries are sent with every page. Keep them short.
- Changing a resource's domain changes its id, which breaks saved resources. Use `idDomain` in the overrides to keep it.
- An archived resource needs a record in `resource-preservation.json`, or the tests fail.
- Next review of the technology pages falls due from the dates in each entry. `npm run atlas:inventory` lists any that are late.
