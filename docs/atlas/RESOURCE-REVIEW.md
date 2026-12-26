# Resource review

Reviewed: 26 December 2026. It covers the 307 listed resources that nobody had reviewed. The other 39 were already verified.

## Result

| Result | Count |
|---|---|
| Source checked and rewritten | 277 |
| Needs a person | 17 |
| Removed from the library, with alternatives for anyone who saved one | 13 |

Two of the 277, Dynamics.js and SpriteJS, now point to their source code because their websites are gone or were taken over.

No resource id changed. The records are in `src/features/resources/resource-reviews.json`, one for each resource, so the review does not have to be repeated.

## Removed

| Why | Resources |
|---|---|
| The address now belongs to someone else | ES6 Console (sports betting), Keyframes.app (sends visitors to an unrelated notification service), AChecker (a different service under the old name) |
| The domain has expired or is for sale | Haikei, Blob Maker, Patternify |
| Server errors on three days | Imageholdr, Placekitten |
| Replaced by the publisher | Remove.bg (sends visitors to Canva), Framer Motion (now Motion, already listed) |
| Listed twice | Ceaser, MDN Learning Area, Motion Graphics |

All of the first two groups answered 200, so a check that reads only status codes would have passed them.

## What "source checked" means

- **From the publisher's page or repository:** the publisher, price, licence and the date of the last code change. For four of them the page did not load, and we read the repository, the documentation or the PDF.
- **Darma's own judgement:** the description, the level, who it suits and the advice, such as "test it by keyboard". Some advice comes from general knowledge and was not tested on that product.
- **Free** means that the publisher says so, that the code has an open licence, or that the tool worked without asking for payment. It is not a promise about the future.
- **Left out, not guessed:** 18 have no known price, 7 no named publisher and 158 no clear licence. Each record lists its gaps under `unverified`.

## Upkeep

| Last code change | Count of the 150 with a repository |
|---|---|
| Within a year | 75 |
| One to three years ago | 32 |
| Over three years ago | 41 |
| Archived by the owner | 2 |

Visitors see a note on the last two groups. We kept them because some still work and are useful for study. This is worth a decision.

## Needs a person

| Reason | Resources |
|---|---|
| Asks visitors to prove they are not a robot | Font Squirrel, JS Bin, Product Hunt, Stack Overflow |
| Did not answer on three days | CSS Keyframe Animation Generator, Cheatography, Glassmorphism Generator, SmoothShadow, Squircley |
| No valid security certificate | Color Safe, CSS Clip-Path Maker |
| Opened, but showed nothing to check | Motionia, OpenClassrooms, SVG Pattern Generator, Boxy SVG |
| Other | A11y Color Contrast Checker, NoCoffee Vision Simulator |

The page warns visitors about the seven in the second and third rows.

## The 59 lost resources

| | 25 December | 26 December |
|---|---|---|
| Restored | 9 | 9 |
| Same project already listed | 4 | 4 |
| Something does the same job | 23 | 37 |
| Only partly covered | 23 | 9 |

Twelve of the 14 gained their match from one new tool, the [CSS Effects Generator](../../src/app/tools/css-effects-generator/): borders, boxes, circles, transitions, text effects, mesh gradients, noise and moving waves. It is original code, with no library. The React cheat sheet is matched by the one-page React sheet on Devhints, and Varvy by PageSpeed Insights, which we ran on a sample page.

**Tested by changing a value and seeing the output change:** all eight effects in the new tool, and ten outside tools: the CSS Portal pattern, filter, scrollbar, menu and animation generators, Get Waves, Neumorphism.io, CSS Arrow Please, the polygon generator and Colormind. Other outside alternatives were opened or judged from their description.

**Still only partly covered:** CSS Font Stack and eight code libraries: CSSynth, GFX, Hover Animation, Rocket, Saffron, Shift.css, Tsunami.js and Twist.js. We found no repository, package or archived copy of those eight, so nobody can say what a full replacement would need.

## Commands

| Command | What it does |
|---|---|
| `npm run resources:evidence -- --out=evidence.json --all` | Reads each publisher's page and saves what it says. It decides nothing. Run it again to continue |
| `npm run resources:build` | Rebuilds the catalogue from the reviews |
| `npm run resources:audit` | Fails if a listed resource has no review, a description is repeated or a link to a Darma tool is wrong |
