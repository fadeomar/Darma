# Where Explore projects made in the admin area should be stored

Status: **waiting for a decision**. Written 25 December 2026.

Until one option is chosen and set up, projects cannot be saved. The editor now says so when it opens.

## What went wrong

PR 117 stores projects in four new Postgres tables. Production does not have them, so every save fails with "relation ExploreProject does not exist".

They were never created because `.gitignore` excludes `*.sql`, so the migration file was left out of the commit without any warning. Running `npx prisma migrate deploy` from `main` does not help: we tried it on an empty local database and it creates no project tables. The ignore rule is now fixed. The migration itself is not in this change, because adding it depends on the decision below.

## Can the existing JSON and GitHub setup do this?

Partly. The admin area can already commit to `content/explorer` through `ElementGitHubRepository`.

| Need | Existing setup |
| --- | --- |
| Create and edit | Yes, as commits |
| Private drafts | **No.** The repository is public, so an unreviewed item can be read by anyone |
| Publish and unpublish | Yes, but only after a deployment, because the site reads files bundled at build time |
| Take something down fully | **No.** It stays in public Git history |
| Difficulty, technologies, credits, script type | Not in the current record format. It would need extending |
| Images and other files | No. The writer handles text files only |
| Version history | Yes, from Git |
| Conflicts | Per branch, not per project, so any other commit at the wrong moment blocks a save |

It also needs a GitHub token in production that can write to the repository. GitHub cannot limit that permission to one folder, so a leaked token could change the site's code.

## Options

### A. Add the four tables to the existing database (recommended)

- Drafts stay private. Publish and unpublish take effect straight away.
- No new service or secret. Admin sign-in already needs this database, so the editor cannot work without it either way.
- The code exists and is tested. It needs approval for one migration that only adds tables.
- Cost: public pages for projects made in the admin area depend on the database, softened by caching. Bundled projects do not.

### B. A private GitHub repository for drafts, with publishing to `content/explorer`

- Closest to JSON-first. Public pages need no database.
- Needs a new private repository, a token, a rewritten storage layer, a wider record format and support for files.
- Publishing and unpublishing wait for a deployment. Published work stays in public history.

### C. Drafts in the database, published copies exported to JSON

- Public pages go back to JSON only, and drafts stay private.
- Needs the migration from A and the token and deployment delay from B.
- Can follow A later without losing anything.

## Recommendation

Choose A now, and consider C if public pages need to work without the database. This goes against the preference for JSON-first storage. The reasons are private drafts, immediate takedown, and avoiding a token that can change the site's code.

Evidence: the missing tables, the ignore rule, the public repository, the record format and the test results. Assumption: that a short wait for publishing, and permanent public history, would matter to the people using this.
