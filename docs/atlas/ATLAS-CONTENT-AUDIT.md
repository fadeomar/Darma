# Tech Atlas content audit

Checked: 24 December 2026. Every entry is listed in [atlas-inventory.json](atlas-inventory.json).

## How to read this

The classification is a first sort made by rules in `scripts/atlas/build-inventory.ts`, plus named exceptions in [atlas-inventory-notes.json](atlas-inventory-notes.json). "Excellent" means complete, linked and with no known fault. It does not mean a specialist has approved every sentence. Resources were checked for a working link and an honest description. They were not each read in full.

"Outdated" resources include 54 archived records. Visitors see one only if they saved it.

## Results after this work

| Type | Total | Excellent | Good but needs enrichment | Thin content | Outdated | Incorrect | Duplicate | Incomplete |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| technology | 20 | 14 | 6 | 0 | 0 | 0 | 0 | 0 |
| guide | 11 | 8 | 3 | 0 | 0 | 0 | 0 | 0 |
| comparison | 13 | 8 | 5 | 0 | 0 | 0 | 0 | 0 |
| career | 20 | 10 | 0 | 0 | 0 | 0 | 0 | 10 |
| way-of-working | 10 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| learning-path | 6 | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| glossary-term | 94 | 80 | 12 | 0 | 0 | 0 | 2 | 0 |
| team-model | 6 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| delivery-stage | 9 | 9 | 0 | 0 | 0 | 0 | 0 | 0 |
| resource-hub | 6 | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| resource | 400 | 38 | 1 | 28 | 64 | 0 | 0 | 269 |

Total: 595 entries. Priorities: P1 44, P2 301, none 250. No P0 items remain open.

## What was wrong before

| Finding | Evidence | Action | Priority |
|---|---|---|---|
| The Atlas had no technology pages, although careers, paths and guides all mention technologies | No route or content folder existed | Added 20 | P0 |
| 59 catalogue links were dead (page gone or domain gone) while the audits said "passed" | Two checks of 410 addresses. The audits never opened a link | Archived, so they are hidden but kept on record | P0 |
| 11 resources had moved, and several official links in careers, paths and guides had too | Same check | Corrected. Two more framework links duplicated newer entries, so those old records were archived instead | P0 |
| 67 resources had a generated description that said nothing | "X is a curated Y resource. Use it as a starting point..." | Rewritten by hand | P1 |
| 361 of 400 resources had never been reviewed | `review.status` | Still true for 300 of the 339 visible ones. See the backlog | P1 |
| Glossary links all read "Role" or "Method", and related terms were never shown | `GlossaryExplorer` | Links now name their target, and related terms and technologies appear | P1 |
| 10 of 20 careers have no learning path | Career data | Not fixed. See the backlog | P1 |
| Two pairs of glossary terms overlap | backlog and product-backlog, CI/CD and continuous-integration | Not merged. This needs an editorial decision | P2 |
| Six team models list no sources | Team data | Not fixed | P2 |

## What was already good

The 16 existing guides and comparisons, 10 ways of working and 6 learning paths are accurate, balanced and mostly free of version numbers that go stale. They needed working links and connections, not rewriting.

## Links that need a person to open them

These gave a server, certificate or timeout error, so they were not archived: colorsafe.co, bennettfeely.com/clippy, snapsvg.io, keyframes.app, brumm.af, cssanimate.com, cheatography.com, glassmorphism.com, squircley.app, spritejs.org, placekitten.com, imageholdr.com and es6console.com. RegExr answers, but says it is temporarily offline.

Some sites refuse automated checks (401, 403 or 429), including pmi.org, lean.org, Unsplash, Pexels, Canva and Stack Overflow. That is not evidence of a fault.
