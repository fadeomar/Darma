# Review of the 31 handoff drafts

Reviewed: 25 December 2026. Package: V15 (22 short CSS and learning notes, 9 expansion briefs).

Each draft was compared with the current guides, comparisons, technology pages, glossary and tool articles. No draft was published as supplied.

## Result

| Decision | Drafts | What happened |
|---|---|---|
| Create | 7 | Became 5 new pages, rewritten and checked against sources |
| Expand | 1 | Added to an existing guide |
| Hold | 3 | A real gap, for a later batch |
| Reject | 20 | Already covered, or too thin to help anyone |

## Create and expand

| Draft | Becomes |
|---|---|
| `grid`, `flex` | `/comparisons/css-grid-vs-flexbox` |
| `data` | `/guides/database-indexes-explained` |
| `backend`, `architecture` | `/guides/idempotency-keys-for-safe-retries` |
| `testing` | `/comparisons/unit-vs-integration-vs-end-to-end-tests` |
| `topic-59` (accessibility checks) | `/guides/how-to-test-website-accessibility`, with the example from `topic-58` |
| `security` | A new section in `/guides/choosing-authentication-for-a-web-app` |

## Hold

Update: all three were written later the same day, as `/guides/fix-out-of-order-search-results`, `/guides/design-tokens-explained` and `/comparisons/rolling-vs-blue-green-deployment`. Parts of the rejected drafts were also reused. See [INTERACTIVE-LEARNING.md](INTERACTIVE-LEARNING.md).

| Draft | Why it is worth doing | What it needs first |
|---|---|---|
| `frontend` (search that ignores old results) | Nothing on Darma covers it | A tested component, and a decision on workstream C's search lab |
| `design` (design tokens) | Only mentioned in the design roadmap | An example tied to the colour shades tool |
| `devops` (rolling and blue-green releases) | Nothing on Darma covers it | Official sources beyond Kubernetes, and a worked rollback |

## Reject

| Drafts | Reason |
|---|---|
| `border`, `circle`, `shape`, `gradient`, `glass`, `shadow`, `palette`, `animation`, `filter`, `wave`, `noise`, `pattern` | About 100 words each. The matching Darma tools let people do the task, and most have a fuller article |
| `font`, `scrollbar`, `hover` | Too thin for a page. MDN answers these better |
| `topic-20` (React), `topic-24` (performance), `topic-28` (canvas) | React has a technology page. The other two repeat well-known documentation |
| `ai` (measuring retrieval) | The RAG technology page already covers test questions, recall and permissions, with a tested example |
| `topic-58` (navigation) | Its example is used in the accessibility guide. It does not need its own page |

## Corrections made to the package

- The booking example now uses a database transaction and a unique key. The package version kept records in memory only.
- The index example says that it does not measure speed.
- The package put one reference on each brief and checked none. Each new page has at least four, all opened on 25 December 2026.

## Evidence and assumptions

- Evidence: search results on 25 December 2026 show many existing pages for all five topics. We did not see search volumes, rankings or Search Console data.
- Assumption: tested examples and plain advice are a reason to choose these pages over others. Check this against search data about 28 days after release.
- All five pages say "Sources checked". They need a second person to review them.
