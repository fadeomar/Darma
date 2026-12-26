# Tech Atlas: current state and next steps

Updated: 26 December 2026.

## State

- Pull requests 120 to 122, 124 and 128 are merged and live. On 26 December 2026 the page check found no errors on the live site at `bc5eb8f`.
- The resource review, the CSS Effects Generator and the page check fixes are on the branch `feat/resource-quality`, in one pull request to `main`. They are **not merged or live**.

## Workstreams

| Workstream | State |
|---|---|
| A. Resource recovery and saved resources | Live. See [RESOURCE-RECOVERY.md](RESOURCE-RECOVERY.md) |
| B. Content from the package | First batch live. The 3 drafts that were on hold are live too. See [CONTENT-REVIEW-V15.md](CONTENT-REVIEW-V15.md) |
| C. Interactive learning | Live. See [INTERACTIVE-LEARNING.md](INTERACTIVE-LEARNING.md) |
| D. SEO release checks | Automatic page check live. See [SEO-PAGE-CHECK.md](SEO-PAGE-CHECK.md). Still to do: Search Console data |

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
| Resource reviews | `src/features/resources/resource-reviews.json`, then `npm run resources:build` |
| Link check results | `docs/atlas/resource-link-evidence.json` |
| Inventory and backlog | `docs/atlas/atlas-inventory.json` and `atlas-backlog.json` |

## Next

1. Review and merge the `feat/resource-quality` pull request soon. The live library still links to an address that now shows betting and one that sends people to an unrelated notification service.
2. Settle the 17 resources that need a person. See [RESOURCE-REVIEW.md](RESOURCE-REVIEW.md).
3. Ask a second person to review pages and resources that say "Sources checked".
4. Decide whether to keep listing libraries whose code has not changed for over three years.
5. Submit the sitemap, then compare search data after about 28 days.
6. Read the resources again by June 2027, starting with prices.

## Good to know

- One unit test fails on `main`: `elements/[slug]/page.test.ts`.
- Search entries are sent with every page. Keep them short.
- Changing a resource's domain changes its id, which breaks saved resources. Use `idDomain` in the overrides to keep it.
- An archived resource needs a record in `resource-preservation.json`, or the tests fail.
- Next review of the technology pages falls due from the dates in each entry. `npm run atlas:inventory` lists any that are late.
