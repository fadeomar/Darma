# Tech Atlas SEO audit

Checked: 24 December 2026, by opening every Atlas page in the sitemap from a production build.

"Before" is an existing build in the main project folder, on another branch. Its Atlas pages come from before this work, but it was not a fresh build of `main`.

| Check | Before | After |
|---|---:|---:|
| Atlas pages in the sitemap | 70 | 99 |
| Pages that load | 70 | 99 |
| Titles over 70 characters | 26 | 0 |
| Pages with no social sharing image | 18 | 0 |
| Internal links checked | 642 | 1,048 |
| Broken internal links, including anchors | 0 | 0 |
| Repeated titles, descriptions or canonicals | 0 | 0 |
| Pages without exactly one main heading | 0 | 0 |
| Missing or invalid structured data | 0 | 0 |
| Skipped heading levels | 0 | 0 |

## Changes

- Shorter, clearer titles on listing, career, way-of-working and resource hub pages.
- Social sharing images restored. Next.js drops the site-wide image when a page sets its own Open Graph details.
- Sharing titles for X added to careers, ways of working and learning paths.
- Visible breadcrumbs, plus article and breadcrumb structured data, on technology pages. No FAQ markup was added there, because Google shows FAQ results for very few sites.
- Sitemap dates for the changed sections now come from the content or a real edit date.
- An unknown technology address returns a proper 404.
- SQL vs NoSQL was not written, so it cannot compete with PostgreSQL vs MongoDB.

## Still open

- Pages are heavy: about 1 MB of HTML before compression, and 1.3 MB for resources and the glossary. Most of it is the search index sent with every page. This was so before, and the new entries add a little.
- Every page is built on request, because the root layout reads a cookie.
- Core Web Vitals were not measured. A local build is not a fair test.

## Limits

There was no access to Search Console or Analytics. Nothing here predicts rankings. After release, submit the sitemap, then compare impressions and indexing after about 28 days.
