# Explore collection expansion: source review and decisions

Six interactive projects were added to Explore using the existing JSON content source
(`content/explorer/items`, `manifest.json`, `catalog.json`). This note records where the
ideas came from, what was checked, and what a reviewer should know.

## Projects

| Id | Title | Category | Prefix |
| --- | --- | --- | --- |
| `javascript-code-quiz` | JavaScript Code Quiz | games / puzzle-games | `dq` |
| `personal-book-manager` | Personal Book Manager | Apps / basic | `bk` |
| `hangman-word-challenge` | Hangman: Word Challenge | games / puzzle-games | `hm` |
| `math-buddy-practice` | Math Buddy | Apps / calculators | `mb` |
| `daily-checklist-planner` | Daily Checklist Planner | Apps / todo-lists | `cl` |
| `math-playground-explorer` | Math Playground | Apps / calculators | `mp` |

Every project is standalone HTML, CSS and vanilla JavaScript with no dependencies, no network
requests and no account. Styles are scoped to a project root class and state is kept in an
IIFE. Saved data uses `darma.explore.<project>.v1` keys, is validated on load, and the project
keeps working when storage is blocked (the sandboxed Explore card previews block it).

## Source and licence review

The supplied archive held 14 ZIP files. Two pairs are byte-identical (SHA-256 checked):
the two BookList archives and the two TODO_LIST_APP archives.

| Archive | Licence information found | Outcome |
| --- | --- | --- |
| Math app ("math-buddy") | `LICENSE` text is MIT, "Copyright (c) 2018 math-buddy". `package.json` says ISC and has no author. | Conflicting. Not copied. Independent rewrite (Math Buddy). |
| BookList (x2) | Only a Font Awesome licence for bundled icons. No licence for the app. Bundles Bootstrap and over 1,600 Font Awesome files. | Not copied. Independent rewrite (Personal Book Manager). |
| Code Quiz | None. Includes image assets. | Not copied. New question bank (JavaScript Code Quiz). |
| Hangman | None. | Not copied. New word lists and drawing (Hangman). |
| Checklist | None. Includes photographic textures. | Not copied. Concept only (Daily Checklist Planner). |
| Mathmads | None. Includes images and a nested ZIP. | Not copied. Concept only (Math Playground). |
| Calculator, five other to-do variants | None. | Not used. Explore already has a calculator and a To Do List App. |

No archive stated a licence that clearly allows redistribution of its code, questions, word
lists or artwork. Where a notice exists (Math Buddy) it contradicts itself. The projects were
therefore written from scratch for Darma and nothing from the archives was copied. The original
ZIP files stay outside the repository.

## Existing content check

The only related published item is `To Do List App` (`cmkiacglx0000l104mylt1ds7`). The Daily
Checklist Planner is deliberately different: separate Today and Backlog lists, day-based
progress, and explicit move and reorder buttons instead of a single list.

## Decisions worth knowing

- **Published state.** New items are `reviewed: true` so they appear in Explore once merged.
  Set them to `false` in the item files if you want a review period first.
- **No browser dialogs.** Delete uses inline confirmation or Undo.
- **Reorder without dragging.** Move up and Move down buttons work with a keyboard and screen readers.
- **Answers stay private.** Hangman keeps the word in a closure and never logs it.
- **No expression evaluation.** Math Playground parses digits with `BigInt` or `Number`.
- **Limits.** Factorial 0 to 200, Fibonacci 0 to 1000, primality up to 1,000,000,000,000, prime list up to 10,000, palindromes up to 60 digits.

## Known limitations

- Explore's **Export HTML** writes a fragment without a doctype, `<title>` or `lang`. The
  projects work in that format, but axe reports `document-title` and `html-has-lang` for the
  exported file. Fixing the exporter is outside this change.
- BigInt needs a current browser.
- The public site reads these items from JSON only when `EXPLORER_CONTENT_SOURCE=json`. With the
  default `database` source they will not appear until the content is also in the database.

## Checking the work

```bash
npm run content:build:explorer-catalog
npm run content:validate:explorer-catalog
npm run content:test:explorer
EXPLORER_CONTENT_SOURCE=json npm run dev -- --hostname 127.0.0.1 --port 3100
QA_ORIGIN=http://127.0.0.1:3100 npm run qa:explore-collection
```

`qa:explore-collection` loads each project as a standalone page at 320, 375, 768, 1024 and 1440 pixels,
runs axe (WCAG 2.2 AA, light and dark), exercises the main journeys, corrupts storage, blocks
storage, loads the Export HTML format, and opens each real Explore page. Screenshots from a run
are in `docs/qa/explore-collection/`.
