# Tech Atlas: current state and next steps

Updated: 24 December 2026.

## State

- Work is on `feat/atlas-content-expansion`, in the worktree `.claude/worktrees/atlas-content`. It is committed there, but not pushed.
- It is ready for review as a pull request. See [ATLAS-IMPLEMENTATION-REPORT.md](ATLAS-IMPLEMENTATION-REPORT.md).

## Where things are

| Thing | Place |
|---|---|
| Technology content | `src/features/technologies/content/` |
| Technology rules and tests | `src/features/technologies/schema.ts` and `technologies.test.ts` |
| Guides and comparisons | `src/features/editorial/editorial-pages.json` |
| Resource corrections | `src/features/resources/resource-overrides.json`, then `npm run resources:build` |
| Inventory and backlog | `docs/atlas/atlas-inventory.json` and `atlas-backlog.json` |

## Next

1. Scan the archived resources.
2. Ask a second person to review the new pages, starting with authentication, MCP and RAG.
3. Push the branch and open the pull request.
4. After release, submit the sitemap and compare search data after about 28 days.
5. Continue with the P1 items in [ATLAS-CONTENT-BACKLOG.md](ATLAS-CONTENT-BACKLOG.md).

## Good to know

- Search entries are sent with every page. Keep them short.
- Changing a resource's domain changes its id, which breaks saved resources. Use `idDomain` in the overrides to keep it.
- Next review of the technology pages falls due from the dates in each entry. `npm run atlas:inventory` lists any that are late.
