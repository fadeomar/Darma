# Resource recovery

> Update, 26 December 2026: the counts and open points below are from the first pass. See [RESOURCE-REVIEW.md](RESOURCE-REVIEW.md) for the current ones.

Checked: 25 December 2026. Baseline: `42d2206` (head of PR 120, still open). Handoff package: V15.

The decisions are in `src/features/resources/resource-preservation.json`, one record per resource, each with what we saw, the date and the alternatives. This page explains how they were made.

## Result for the 59 records in the handoff package

All 59 matched one catalogue record each, by address.

| Decision | Count | Meaning |
|---|---|---|
| Restored | 9 | The project still exists elsewhere. The catalogue now links to it, with the same resource id |
| Successor | 4 | The same project already has another live catalogue entry. Two are GSAP 3 replacing TweenMax and TweenLite |
| Alternative | 23 | At least one live option does the same job |
| Partial alternative | 23 | Related options exist, but none does the whole job. This is not a recovery |

Six more records were handled the same way: Bounce.js and Snap.svg (restored to their repositories), CSS Noise Generator and CSS Portal Spinners Generator (newly archived), and the old Angular and Vue pages (already archived).

## What the evidence shows

- **Many of the dead addresses may never have worked.** The Internet Archive has no working copy of any of the 20 dead CSS Portal addresses it was asked about, but has recent copies of all six live CSS Portal pages used for comparison. This is strong evidence, not proof.
- **A 200 response can be a dead site.** `bouncejs.com` and `cssnoise.com` answer 200, then send the browser to a parked page. The new link check looks for this.
- **CSS Font Stack may come back.** It worked on 21 October 2026. Recheck it before treating it as gone.

## How "does the same job" was judged

- Darma tools: the feature was found in the tool's code (for example the arrow and triangle presets in the clip path tool).
- Outside tools: judged from the publisher's own title and description. They were not used side by side.

## Licences and local copies

No third-party code was copied into Darma.

| Project | Licence | Copying |
|---|---|---|
| Animatelo, Animatopy, Bounce.js, Obnoxious.css, Three Dots, Tuesday, Vivify | MIT | Allowed with the notice |
| Tachyons Animate | ISC | Allowed with the notice |
| Snap.svg | Apache-2.0 | Allowed with the notice |
| Mimic.css | None stated | Not allowed. Link only |

Vivify and Tuesday no longer have a working demo page, so they are the best candidates for a small local demo. Fonts, images and scripts in those repositories have not been audited.

## What was not used from the package

- **Its candidate links.** 47 of 59 were documentation pages. A documentation page does not replace a generator.
- **Its three repository guesses.** `shakrmedia/tuesday`, `n3r4zzurr0/three-dots` and `gl-ict/mimic` all return 404. The repositories above were found separately.
- **Its adapter code.** The idea of a side file was kept. The code was rewritten to key on resource id, because addresses change and saved items use ids.
- **Its local guides as replacements.** They will be reviewed as content, not offered as recovered tools.

## Still open

- 23 of the 59 records have only partial cover.
- 11 records have no archive history: seven lookups were refused for too many requests, and four were not tried. They say `not-checked`.
- 8 active links could not be reached and 2 have a certificate error. See `resource-link-evidence.json`. They need a check on another day.
- 25 active links refuse automated checks. They need a person with a browser.
- 20 active links redirected. Seven were corrected with the same ids. The rest are language or landing page redirects, would duplicate another record, or need a person to decide. The NoCoffee extension page looks removed and needs checking in Chrome.
- About 300 active records still need a content review: a working link does not make a record verified.

## Commands

| Command | What it does |
|---|---|
| `npm run resources:links` | Checks the links that are due and saves the results. Stops after 55 seconds. Run it again to continue |
| `npm run resources:audit` | Checks the catalogue and the recovery records |

To archive a resource, set its `review` in `resource-overrides.json`, add a record to `resource-preservation.json`, then run `npm run resources:build`. The tests fail if the record is missing.
