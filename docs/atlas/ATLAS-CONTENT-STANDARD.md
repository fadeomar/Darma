# Tech Atlas content standard

This adds to [CONTENT_GOVERNANCE.md](CONTENT_GOVERNANCE.md) and [REVIEW_PLAYBOOK.md](REVIEW_PLAYBOOK.md). The technology fields are enforced in `src/features/technologies/schema.ts`.

## A technology entry needs

- What it is, the problem it solves and how it works in 3 to 6 steps.
- When to choose it, when not to, strengths and limits.
- First steps, at least one example, common mistakes, alternatives, a checklist and questions.
- At least three references, one of them official or a standard.
- A version note with its own source. Keep version facts there, so the rest stays true for longer.
- A review date, a next review date and a priority.

There is no word count. If a section would be filler, write a shorter one.

## Examples

- `ran`: someone executed exactly this code and saw the stated result.
- `not-run`: say why. The page tells the reader.
- Use invented data. Never use real names, addresses, keys or records.

## Review status

| Status | Meaning | What visitors see |
|---|---|---|
| `draft` | Not ready. The tests stop it being published | Nothing |
| `source-checked` | The author checked the facts against the sources | "Sources checked" |
| `maintainer-reviewed` | A second person has reviewed it | "Reviewed by a maintainer" |

For guides and comparisons, add `reviewer` only after that person has done the review.

Change `lastReviewed` only when someone has checked the entry again. Never update it with a script or during a formatting change. Priority P0 is for fast-moving or high-risk topics, P1 for normal ones and P2 for stable ones.

## Style

- Plain UK English. Short sentences. No long dashes and no hype.
- Separate fact from advice. Do not quote a benchmark or a popularity figure without its source and date.
- Describe people by their situation.
- Write from sources in your own words. Do not copy their structure or text.

## Checks

| Command | What it does |
|---|---|
| `npm run technologies:audit` | Duplicates, broken links between entries, dates, sources, sitemap, search and style |
| `npm run atlas:quality` | All Atlas audits, including the one above |
| `npm run resources:links` | Opens active catalogue links that are due a check, spots parked domains and saves the results, so the next run continues |
| `npm run atlas:links` | Opens every catalogue link and every cited source. `--scope=resources` checks only the catalogue. `--user-agent=...` changes how it introduces itself |
| `npm run seo:pages` | Opens every page in the sitemap from a production build and checks what a search engine receives. Add `-- --base=https://...` for a live site. See [SEO-PAGE-CHECK.md](SEO-PAGE-CHECK.md) |
| `npm run atlas:inventory` | Rebuilds the inventory and warns about overdue reviews |
