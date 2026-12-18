# Explore batch 04

Ten approved projects increase the JSON catalog from 92 to 102 public entries.

| Project | Explore ID and slug | Source | Implementation notes |
| --- | --- | --- | --- |
| Weekly Bar Chart | `interactive-weekly-bar-chart` | Darma original · MIT | Scale CSS bars from numeric inputs and expose every value as readable text. |
| Category Expense Dashboard | `category-expense-dashboard` | [expense tracker](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/067-expense%20tracker) · MIT | Aggregate transactions by category and compare their share of the selected month. |
| Milestone Progress Board | `milestone-progress-dashboard` | [progress steps](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/002-progress%20steps) · MIT | Calculate progress from completed milestones and update semantic progress elements. |
| Pricing Plan Comparison | `interactive-pricing-comparison` | Darma original · MIT | Render the same plan data with alternate billing totals and an accessible selection state. |
| Workshop Signup Walkthrough | `multi-step-workshop-form` | Darma original · MIT | Validate one panel at a time, manage focus and render the final review as plain text. |
| Geometric Art Gallery | `geometric-art-gallery` | [image carousel](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/035-image%20carousel) · MIT | Switch gallery panels with looped navigation, keys and a live caption. |
| Color Harmony Palette | `harmony-color-palette-generator` | Darma original · MIT | Convert hue offsets into HSL color swatches and expose CSS-ready values. |
| CSS Gradient Workbench | `css-gradient-workbench` | Darma original · MIT | Update a CSS background and serialize the configuration into a declaration. |
| 8×8 Pixel Art Editor | `eight-bit-pixel-editor` | Darma original · MIT | Represent artwork as a pixel array and render it to a canvas for PNG export. |
| Visual Design Quiz | `visual-design-quiz` | [quiz app](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/046-quiz%20app) · MIT | Render radio groups safely, score responses and show an explanation before advancing. |

Community projects are pinned to [af1340484b99](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab). The [MIT notice](../batch-02/upstream/LICENSE) is included in the adapted HTML so it is retained in copied and exported code. Darma originals use locally authored markup, styling and logic and carry their own MIT notice.

## Validation

Catalog validation and all 115 content tests passed. The manifest reports 102 approved projects, with all earlier records preserved.

Run `npm run content:test:explorer` and `npm run content:validate:explorer-catalog` from the checkout. For browser QA, run `QA_ORIGIN=http://127.0.0.1:3100 QA_CHROMIUM=chromium node scripts/qa/explore-expansion.mjs 04` against a running Darma instance.
