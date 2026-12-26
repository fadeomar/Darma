# Interactive learning in the Atlas

Reviewed: 25 December 2026. Source: the 8 prototypes in handoff package V15.

## Decisions

| Prototype | Decision | Why, and what happened |
|---|---|---|
| Resource Directory | Reject | The resource explorer already searches and filters. Recovery details now show in the saved view |
| CSS Workbench | Reject as a tool | Six of its nine modes repeat existing tools. Gaps are listed below |
| Animation Lab | Reuse as a lesson | Reduced motion became an exercise in the CSS Transform Generator article. Its effects overlap with CSS Loaders and the transform tool |
| Asynchronous Search Lab | Reuse as a lesson | Rebuilt with an on and off switch and a record of what arrived when |
| Design Tokens Lab | Reuse as a lesson | Rebuilt as a challenge with real contrast checks in two themes |
| CSS Learning Lab | Integrate | Became the practice component, with a check for each condition and a hint |
| Visual Learning Lab | Integrate | Became the walkthrough component. Four topics rewritten, two left out |
| Learning Journeys | Extend existing | Learning paths already have stages and saved progress. Ten stages now link to practice |

No new tool, route type or navigation was added.

## How it works

- A guide or comparison section can have one `lab` in `editorial-pages.json`. The types are `walkthrough`, `practice`, `search-race` and `tokens`.
- The content is in `src/features/learning-labs/`. The tests fail if a lab is not used or a learning path points at a missing section.
- Labs are rendered on the server, so the task and every step of the first scenario are in the page before any script runs. A guide loads code only for the kind of lab it shows.
- Every lab says what it does not show.

| Step | Where it happens |
|---|---|
| Discover | Search, technology pages, learning paths |
| Understand | The guide text |
| Visualise | Walkthroughs |
| Practise | CSS exercises, the search lab, the token challenge |
| Validate | Checks with hints, code examples that say what was run |
| Build | Learning path projects, Darma tools, Explore projects |

## Security of the CSS exercises

- The preview is an iframe without `allow-scripts`, so nothing in it can run.
- Its content security policy is `default-src 'none'`. A `url()` or `@import` loads nothing.
- A visitor's CSS is written as text, never as HTML. We tried to break out with a closing style tag and an image with an error handler. No element was added, no script ran and no request was sent.
- Nothing a visitor types is stored or sent.

## The 20 rejected drafts

| Draft | Reused in |
|---|---|
| `hover`, `border` (focus outline) | The missing focus outline exercise |
| `animation` | The reduced motion exercise |
| `palette` | The token challenge |
| `shape` | A note on buttons in the Clip Path Generator article |
| `shadow` | A note on forced colours in the Box Shadow Generator article |
| `scrollbar` | A keyboard check in the accessibility guide |
| `topic-58` | The example in the accessibility guide (first batch) |
| `circle`, `gradient`, `glass`, `wave`, `noise`, `pattern`, `filter`, `font`, `topic-20`, `topic-24`, `topic-28`, `ai` | Not reused. The useful part is already in a Darma article or technology page, or is better covered by MDN. They stay in the handoff package |

## Known gaps

- Update, 26 December 2026: the CSS Effects Generator now covers borders and text effects. Darma still has no tool for repeating patterns.
- Progress in a single exercise is not saved. Learning path progress is.
- Not tested: screen reader, real phone, Safari or Firefox.
