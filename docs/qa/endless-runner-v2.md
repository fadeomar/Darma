# Endless Runner V2 handoff

Built on 2026-12-29 on `feat/endless-runner-v2`, from `main` at `b0db0037`.
Run the checks with the instructions in `scripts/qa/README.md`.

## What changed

- **Rules** now live in one place, `runnerSim.ts`, with no Phaser, clock or
  browser code. It moves in fixed steps, so pausing means "do not step". Phaser
  still draws the game, but its physics engine is no longer used here: V1 split
  time between the two, which caused the pause faults.
- **Score** is worked out from distance, coins and milestones each time, so
  nothing can absorb anything else.
- **World**: an original fox explorer, six obstacles, tokens and five scenery
  layers, rendered offline from models in `scripts/games/endless-runner-art`.
- **Sound**: ten short original effects through one volume control, plus
  optional wind that is off by default.
- **Page**: the game is at the top, one press starts it, and score, stage and
  buttons stay on screen together.

## Findings from the plan

| ID | Result |
| --- | --- |
| ER-001 score | Fixed. A coin plus 5 metres now adds 30. V1 best scores are kept and shown apart. |
| ER-002 pause | Fixed. Position, speed, shield and slide are identical before and after a pause. |
| ER-003 storage | Reproduced on production: blocked storage crashed V1 before Start appeared. Fixed. |
| ER-004 loading | Fixed. Play appears when the scene is ready. Failures offer "Try again" or plain shapes. |
| ER-005 timing | Fixed by design. Same run at 30, 60, 120 and 144 frames a second. A stall slows the game, it never skips ahead. |
| ER-006, 007, 008 artwork | Replaced. |
| ER-009, 010 fairness | Every obstacle pair is cleared at its tightest gap with a 60 ms error either way. 200 four-minute runs had a safe path and no unreachable coin. |
| ER-011 sound | Replaced for this game only. The shared synth is untouched. |
| ER-012 start and HUD | Fixed. |
| ER-013 best score | "Best" changes only when a run ends. |
| ER-014 slide and touch | A tap is a full short slide. Holding lasts up to 0.9 seconds. Lost and cancelled touches let go. |
| ER-015 resources | No tweens, fixed pools, nothing created during play. |
| ER-016 page text | Updated text, card and sharing image, all taken from the real game. |

Also fixed: V1's grace period for ledges allowed a second jump in the air, and
there are no ledges.

## Choices worth a second look

These are judgements, not measurements. Playtesting may change them.

- Scoring values (1 per metre, 25 per coin, 50 per 250 metres).
- Speed goes from 300 to 600 over two and a half minutes. V1 took 38 seconds.
- Slide length and the gaps between obstacles.
- A fox rather than a human explorer.

## Test results

| Check | Result |
| --- | --- |
| Project unit tests | 2,765 passed, 9 skipped (already skipped on `main`), 0 failed |
| Game rules tests | 26 passed |
| Chrome browser suite | 22 of 22 |
| Firefox browser suite | 22 of 22 |
| WebKit browser suite | 21 of 22. Sound skipped: this WebKit build has no Web Audio |
| Automated accessibility (axe, WCAG 2.2 A and AA) | No problems in the game at 7 sizes, in ready, paused, settings and results |
| Existing regression checks for this page | 3 of 3, updated for the new layout |
| Production build, types and lint | Passed |
| Site-wide search page check | 372 pages, 0 errors, 0 warnings |

## Measurements

One Windows PC with an NVIDIA GTX 1650, installed Chrome. Not a claim about
other devices.

| | V1 (production) | V2 |
| --- | --- | --- |
| Frame rate, 1440 px | 59 fps | 57 fps |
| Frame rate, phone size | 56 fps | 57 to 60 fps |
| Phone size, processor slowed 4 times | not measured | 59 fps |
| Frame rate in automated Firefox (no graphics card) | 3.5 fps | 15.8 fps |
| Memory of one WebKit page while playing | 1,479 MB | 1,357 MB (about 990 MB is the empty browser) |
| Artwork downloaded | 1.32 MB of backgrounds, plus the character | 0.6 MB |
| Sound downloaded | none, made by the browser | 0.12 MB |
| Distance down a phone page to the game | 977 px | about 285 px |
| Presses to start, first visit | 2 | 1 |

Key press to visible jump: 47 ms median on desktop size, 31 ms on phone size.

Endurance: 60 minutes of play in one run at six times speed. Memory after
clean-up went from 10.2 MB to 9.75 MB, objects stayed at 97, no errors.
A separate run at normal speed held 60 fps and 9.6 MB at 15 minutes. It was set to
run for 60 minutes and was still going when this was written.

One desktop reading showed 30 fps. It did not happen again when V1, V2 and an
empty page were measured in turn, so it is recorded as a one-off.

## Not tested

- A real iPhone or Android phone, including sound, Bluetooth and interruptions.
- Safari on a Mac.
- A person listening to the sounds. Levels were set by measurement only.
- A real screen reader. Menus should work with one. The run itself relies on
  seeing the obstacles, and the game says so.
- Play by people. Fairness was proved with a scripted player.

## Before release

1. Play it, listen to it, and try it on a real phone.
2. Agree the choices listed above.
3. Done: the unused V1 images and their notices were removed after release.
4. Then commit, open a pull request, and check the live page after merging.
