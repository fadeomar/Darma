# Explore batch 03

Ten approved projects increase the JSON catalog from 82 to 92 public entries.

| Project | Explore ID and slug | Source | Implementation notes |
| --- | --- | --- | --- |
| BMI Calculator | `body-mass-index-calculator` | Darma original · MIT | Normalize units and display a rounded result from numeric form inputs. |
| Loan Payment Planner | `fixed-loan-payment-planner` | Darma original · MIT | Apply a fixed-rate amortization formula and handle the zero-interest case. |
| Tip & Bill Splitter | `tip-and-split-calculator` | Darma original · MIT | Round the tip once in cents and distribute the remainder across the group. |
| Three-Lane Kanban Board | `three-lane-kanban-board` | Darma original · MIT | Render task state with DOM nodes and provide explicit move controls for touch and keyboard. |
| Daily Water Goal Tracker | `daily-water-goal-tracker` | [drink water](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/016-drink%20water) · MIT | Map discrete increments to a progress bar and store the count by local date. |
| Focus Cycle Timer | `focus-cycle-pomodoro` | Darma original · MIT | Use a deadline to keep a pausable countdown accurate when timers are throttled. |
| Quick Notes Notebook | `notebook-quick-notes` | [notes app](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/033-notes%20app) · MIT | Bind a single editor to multiple records and persist plain text safely. |
| Monthly Date Picker | `monthly-date-picker-calendar` | Darma original · MIT | Build a month grid with date arithmetic, including leap years and month boundaries. |
| Flip Deck Flashcards | `flip-deck-flashcards` | [memory cards](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/072-memory%20cards) · MIT | Cycle through a collection with wraparound navigation and accessible disclosure state. |
| Typing Sprint | `typing-sprint-speed-test` | [typing game](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab/070-typing%20game) · MIT | Compare typed words, schedule a timed round and measure accuracy independently of speed. |

Community projects are pinned to [af1340484b99](https://github.com/solygambas/html-css-javascript-projects/tree/af1340484b994cb416a25b4001ee39002afaf1ab). The [MIT notice](../batch-02/upstream/LICENSE) is included in the adapted HTML so it is retained in copied and exported code. Darma originals use locally authored markup, styling and logic and carry their own MIT notice.

## Validation

Catalog validation and all 115 content tests passed. The manifest reports 92 approved projects, with the previous 82 records preserved.

Run `npm run content:test:explorer` and `npm run content:validate:explorer-catalog` from the checkout. For browser QA, run `QA_ORIGIN=http://127.0.0.1:3100 QA_CHROMIUM=chromium node scripts/qa/explore-expansion.mjs 03` against a running Darma instance.
