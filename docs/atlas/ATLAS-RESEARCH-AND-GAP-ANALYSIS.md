# Tech Atlas research and gap analysis

Researched: 24 December 2026.

## Evidence

| Finding | Source | How far to trust it |
|---|---|---|
| JavaScript 62.0%, Python 58.0% and TypeScript 43.8% used by respondents. PostgreSQL 57.9%, SQLite 42.1%, Redis 28.3%, MongoDB 19.0% | [Stack Overflow Developer Survey 2026](https://survey.stackoverflow.co/2026/technology) | A large survey of people who chose to answer. Not a measure of all developers |
| TypeScript first on GitHub, then Python, then JavaScript | [Coverage of Octoverse 2026](https://www.techrepublic.com/article/news-github-octoverse-2026-typescript-rust/) | Read through news coverage, not the original report |
| Vite close to webpack in use, with higher satisfaction | [State of JavaScript 2025](https://2025.stateofjs.com/en-US/libraries) | Frontend audience, self-selected |
| Passkeys and context engineering rated "Adopt", with a warning about using MCP by default | [Thoughtworks Technology Radar](https://www.thoughtworks.com/radar) | One consultancy's judgement. Read in part |
| The July 2026 MCP specification is stateless | [MCP changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) | Primary source |
| TypeScript 7 uses a native compiler | [TypeScript team](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) | Primary source |

## Assumptions

- People arrive with a question such as "what is this for" or "which should I choose". This comes from how competing pages are organised, not from Darma's own search data.
- The first 20 technologies were chosen because surveys show wide use and because existing Darma careers, paths or tools already refer to them.

## Not available

- Google Search Console and Analytics for Darma, so there are no real queries, clicks or rankings here.
- Search volume and keyword difficulty. None are quoted, because none were measured.
- Google Trends was not consulted. Searches did not return Reddit threads that could be cited.
- roadmap.sh was sampled, not studied in full.

## How others cover the same ground

| Source | Strong at | Gap Darma can fill |
|---|---|---|
| Official documentation and MDN | Accuracy and depth | Rarely says when not to use something |
| roadmap.sh | Order of learning | Many nodes give little help with a decision |
| Vendor comparison pages | Detail | The author usually sells one of the options |

Darma's useful position is honest limits, tested examples, and links to tools that people can use straight away.

## Gaps

| Gap | Decision |
|---|---|
| Technology pages | New `/technologies` section, in 8 categories that each hold real content |
| Common decisions | 5 comparisons and 3 guides |
| Words the new pages rely on | 20 glossary terms |
| SQL vs NoSQL page | Not made. It would compete with PostgreSQL vs MongoDB for the same question |
| Separate pages for e-commerce databases, AI stacks and deployment | Deferred. The database and stack guides cover the common part |
| New database or CMS | Not needed. Typed files are reviewable and cost nothing to run |
