# SEO page check

`npm run seo:pages` opens every page in the sitemap and reads the HTML and headers a search engine receives, with no scripts run.

| Command | Use |
|---|---|
| `npm run build`, then `npm run seo:pages` | Before you open a pull request. It starts the build, checks it and stops it. No database is needed |
| `npm run seo:pages -- --base=https://darma-lake.vercel.app` | After a release |
| `npm run seo:pages -- --images` | Also opens every sharing image. Slower, so it is mainly for CI |

It also runs on pull requests that change the site, in `.github/workflows/seo-pages.yml`. To make a failure block merging, a maintainer must mark it as a required check in the GitHub settings.

## Errors

These fail the check:

- a sitemap page that does not answer 200, is blocked by robots.txt or asks not to be indexed
- a sitemap address that is repeated, on another domain, or has a query
- no title, description, main heading, canonical link or sharing image, or more than one title, main heading or canonical link
- a canonical link that is not the page's own sitemap address
- the same title or description on two pages
- structured data that is not valid JSON or has no schema.org context
- a link to a page that fails, or to a section that does not exist
- a filtered or search page that can be indexed

## Warnings

These need a person to decide: long titles, very short or long descriptions, links that redirect, and pages no other checked page links to.

## What it does not tell you

- Whether a page is useful, accurate or reviewed. That is still a person's decision.
- Whether Google has indexed a page, or how it ranks. Use Search Console.
- Speed for real visitors, or accessibility.
- Whether structured data matches the page or qualifies for a rich result.

## First run, 25 December 2026

Production had 128 errors in 327 pages, none of them in Atlas articles: 125 Explore and game pages had no sharing image, `/categories` and `/collections` had no canonical link, and `/categories` had no main heading. All are fixed on this branch, and the local build has none.

There were 56 warnings. The largest group is long titles and descriptions on older Explore projects.

## Second run, 26 December 2026

The local build of `feat/resource-quality` had 328 pages, 0 errors and 0 warnings. The older Explore projects now have shorter search titles and fuller descriptions, and `/explore` lists every project by name, so each one has a link to it.
