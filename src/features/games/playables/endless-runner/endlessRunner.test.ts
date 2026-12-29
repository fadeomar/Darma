import { describe, expect, it } from "vitest";
import { createAutopilot } from "./runnerAutopilot";
import { scoreRun } from "./runnerScoring";
import {
  createRunnerSim,
  createStepClock,
  HAZARDS,
  isShielded,
  JUMP_AIR_MS,
  JUMP_CURVE,
  MAX_LIVES,
  MAX_SPEED,
  minimumGapMs,
  nextAction,
  PLAYER_X,
  pressDown,
  pressJump,
  releaseDown,
  runnerScore,
  SHIELD_MS,
  SLIDE_MAX_MS,
  speedAt,
  START_SPEED,
  STEP_MS,
  stepRunner,
  TIERS,
  type HazardKind,
  type RunnerSim,
  type RunnerSimEvent,
} from "./runnerSim";
import { DEFAULT_SAVE, MAX_SCORE, parseSave, readSave, recordRun, resetRecords, writeSave } from "./runnerStorage";

const KINDS = Object.keys(HAZARDS) as HazardKind[];
const ignore = () => {};

function run(sim: RunnerSim, steps: number, events: RunnerSimEvent[] = []) {
  for (let i = 0; i < steps; i += 1) stepRunner(sim, (event) => events.push(event));
  return events;
}

/** A run with no spawning, for testing one thing at a time. */
function emptyRun(timeMs = 0) {
  const sim = createRunnerSim(1);
  sim.nextSpawnAt = Number.POSITIVE_INFINITY;
  sim.timeMs = timeMs;
  sim.speed = speedAt(timeMs);
  return sim;
}

function place(sim: RunnerSim, kind: HazardKind, x: number, slot = 0) {
  Object.assign(sim.hazards[slot], { active: true, id: sim.nextId++, kind, x, prevX: x, hit: false, passed: false });
}

/** Active time at which the run has reached a given speed. */
function timeAtSpeed(speed: number) {
  let time = 0;
  while (speedAt(time) < speed) time += 50;
  return time;
}

describe("score", () => {
  it("adds coins, distance and milestones without absorbing any of them", () => {
    expect(scoreRun(1240, 18)).toMatchObject({ distancePoints: 1240, coinPoints: 450, milestonePoints: 200, total: 1890 });
    // The V1 bug: a coin, then 5 more metres, must be worth 30 points.
    expect(scoreRun(105, 1).total - scoreRun(100, 0).total).toBe(30);
  });

  it("never returns a negative or invalid score", () => {
    for (const bad of [Number.NaN, -50, Number.POSITIVE_INFINITY]) expect(scoreRun(bad, bad).total).toBe(0);
  });

  it("announces each milestone once and never lowers the score", () => {
    const sim = emptyRun();
    let previous = 0;
    const events: RunnerSimEvent[] = [];
    for (let i = 0; i < 60 * 90; i += 1) {
      run(sim, 1, events);
      const { total } = runnerScore(sim);
      expect(total).toBeGreaterThanOrEqual(previous);
      previous = total;
    }
    const metres = events.filter((event) => event.type === "milestone").map((event) => (event as { metres: number }).metres);
    expect(metres.length).toBeGreaterThan(2);
    expect(metres).toEqual(metres.map((_, index) => (index + 1) * 250));
    expect(runnerScore(sim).milestones).toBe(metres.length);
  });
});

describe("frame timing", () => {
  function play(frameMs: number, seconds: number) {
    const sim = createRunnerSim(7);
    const pilot = createAutopilot();
    const clock = createStepClock();
    let steps = 0;
    for (let frame = 0; frame < Math.round((seconds * 1000) / frameMs); frame += 1) {
      for (let n = clock.advance(frameMs); n > 0; n -= 1) {
        pilot(sim, ignore);
        stepRunner(sim, ignore);
        steps += 1;
      }
    }
    return { sim, steps };
  }

  it("gives the same run at 30, 60, 120 and 144 frames a second", () => {
    const base = play(1000 / 60, 40);
    for (const rate of [30, 120, 144]) {
      const other = play(1000 / rate, 40);
      expect(Math.abs(other.steps - base.steps)).toBeLessThanOrEqual(1);
      expect(Math.abs(other.sim.metres - base.sim.metres)).toBeLessThan(0.5);
      expect(other.sim.coins).toBe(base.sim.coins);
      expect(other.sim.lives).toBe(base.sim.lives);
    }
  });

  it("slows down after a stall instead of jumping ahead", () => {
    const clock = createStepClock();
    expect(clock.advance(5000)).toBe(4);
    expect(clock.advance(STEP_MS)).toBeLessThanOrEqual(2);
    expect(clock.dropped()).toBeGreaterThan(200);
    expect(clock.advance(Number.NaN)).toBe(0);
  });
});

describe("movement", () => {
  it("resumes a jump exactly where it was paused", () => {
    const straight = emptyRun();
    pressJump(straight);
    run(straight, 30);

    const paused = emptyRun();
    pressJump(paused);
    run(paused, 12);
    releaseDown(paused); // pausing always lets go of Down
    const frozen = structuredClone(paused);
    expect(paused.velocity).not.toBe(0);
    expect(paused).toEqual(frozen); // nothing changes without a step
    run(paused, 18);
    expect(paused.height).toBeCloseTo(straight.height, 6);
  });

  it("never double jumps", () => {
    const sim = emptyRun();
    const events: RunnerSimEvent[] = [];
    pressJump(sim);
    run(sim, 2, events);
    pressJump(sim);
    run(sim, 20, events);
    expect(events.filter((event) => event.type === "jump")).toHaveLength(1);
  });

  it("keeps a jump pressed just before landing, but not an early one", () => {
    const land = JUMP_CURVE.length - 1;
    for (const [pressAt, jumps] of [[land - 5, 2], [land - 20, 1]]) {
      const sim = emptyRun();
      const events: RunnerSimEvent[] = [];
      pressJump(sim);
      run(sim, pressAt, events);
      pressJump(sim);
      run(sim, 40, events);
      expect(events.filter((event) => event.type === "jump")).toHaveLength(jumps);
    }
  });

  it("keeps a jump pressed at the very start of a slide", () => {
    const sim = emptyRun();
    pressDown(sim, ignore);
    pressJump(sim);
    const events = run(sim, 15);
    expect(events.some((event) => event.type === "jump")).toBe(true);
    expect(sim.sliding).toBe(false);
  });

  it("ends every slide, even if the release is never received", () => {
    const sim = emptyRun();
    pressDown(sim, ignore);
    run(sim, Math.ceil(SLIDE_MAX_MS / STEP_MS) + 1);
    expect(sim.sliding).toBe(false);
    pressDown(sim, ignore); // and Down works again
    expect(sim.sliding).toBe(true);
  });

  it("fast-falls, then slides if Down is still held", () => {
    const sim = emptyRun();
    pressJump(sim);
    run(sim, 12);
    pressDown(sim, ignore);
    const events = run(sim, 15);
    expect(events).toContainEqual({ type: "land", hard: true });
    expect(sim.sliding).toBe(true);
    expect(JUMP_AIR_MS).toBeGreaterThan(27 * STEP_MS);
  });
});

describe("lives", () => {
  it("takes one life per hit and protects for the full shield, in game time", () => {
    const sim = emptyRun();
    place(sim, "rock", PLAYER_X + 40, 0);
    place(sim, "crate", PLAYER_X + 200, 1); // arrives while shielded
    const events = run(sim, 60);
    expect(events.filter((event) => event.type === "hit")).toHaveLength(1);
    expect(sim.lives).toBe(MAX_LIVES - 1);
    expect(isShielded(sim)).toBe(true);
    run(sim, Math.ceil(SHIELD_MS / STEP_MS));
    expect(isShielded(sim)).toBe(false);
  });

  it("ends once, on the third hit, and then stops scoring", () => {
    const sim = emptyRun();
    const events: RunnerSimEvent[] = [];
    for (let i = 0; i < 3; i += 1) {
      place(sim, "rock", PLAYER_X + 30);
      run(sim, 130, events);
    }
    expect(events.filter((event) => event.type === "over")).toHaveLength(1);
    const { total } = runnerScore(sim);
    run(sim, 100);
    expect(runnerScore(sim).total).toBe(total);
  });
});

describe("fairness", () => {
  /** Milliseconds of start-time freedom that clear a single hazard. */
  function windowMs(kind: HazardKind, speed: number) {
    let clear = 0;
    for (let lead = 0; lead < 70; lead += 1) {
      const sim = emptyRun(timeAtSpeed(speed));
      place(sim, kind, PLAYER_X + (sim.speed / 60) * 70);
      run(sim, lead);
      if (HAZARDS[kind].action === "jump") pressJump(sim);
      else {
        pressDown(sim, ignore);
        releaseDown(sim); // a tap must be enough
      }
      run(sim, 110 - lead);
      if (sim.lives === MAX_LIVES) clear += 1;
    }
    return clear * STEP_MS;
  }

  it("leaves a workable timing window for a tap at every speed", () => {
    for (const kind of KINDS) {
      for (const speed of [START_SPEED, 400, 500, MAX_SPEED]) expect(windowMs(kind, speed), `${kind} at ${speed}`).toBeGreaterThanOrEqual(130);
    }
  });

  it("clears every hazard pair at the tightest gap of its tier, with timing errors", () => {
    for (const tier of TIERS) {
      for (const speed of [speedAt(tier.from), tier.from >= 90_000 ? MAX_SPEED : speedAt(tier.from + 44_000)]) {
        for (const first of KINDS) {
          for (const second of KINDS) {
            for (const error of [-60, 0, 60]) {
              const sim = emptyRun(timeAtSpeed(speed));
              const start = PLAYER_X + sim.speed * 1.2;
              place(sim, first, start, 0);
              place(sim, second, start + (sim.speed * (minimumGapMs(first, second, sim.speed) + tier.slackMs)) / 1000, 1);
              let flip = 1;
              const pilot = createAutopilot(() => (flip *= -1) * error);
              for (let i = 0; i < 240; i += 1) {
                pilot(sim, ignore);
                stepRunner(sim, ignore);
              }
              expect(sim.lives, `${first} then ${second} at ${speed}, error ${error}`).toBe(MAX_LIVES);
            }
          }
        }
      }
    }
  });

  // 200 runs in four batches, so a busy machine does not hit the time limit.
  it.each([1, 51, 101, 151])("has a safe path and reachable coins in 50 seeded four-minute runs from seed %i", (first) => {
    let coins = 0;
    let missed = 0;
    for (let seed = first; seed < first + 50; seed += 1) {
      const sim = createRunnerSim(seed);
      const pilot = createAutopilot();
      const live = new Set<number>();
      for (let i = 0; i < 60 * 240; i += 1) {
        pilot(sim, ignore);
        stepRunner(sim, ignore);
        for (const coin of sim.coinPool) if (coin.active && coin.x < PLAYER_X - 60) live.add(coin.id);
      }
      expect(sim.lives, `seed ${seed}`).toBe(MAX_LIVES);
      coins += sim.coins;
      missed += live.size;
    }
    expect(coins).toBeGreaterThan(2_500);
    expect(missed).toBe(0);
  }, 20_000);

  it("repeats a run exactly from its seed and varies between seeds", () => {
    const signature = (seed: number) => {
      const sim = createRunnerSim(seed);
      const pilot = createAutopilot();
      const kinds: string[] = [];
      let last = 0;
      for (let i = 0; i < 60 * 60; i += 1) {
        pilot(sim, ignore);
        stepRunner(sim, ignore);
        for (const hazard of sim.hazards) if (hazard.active && hazard.id > last) { last = hazard.id; kinds.push(hazard.kind); }
      }
      return kinds.join();
    };
    expect(signature(5)).toBe(signature(5));
    expect(signature(5)).not.toBe(signature(6));
  });

  it("hints at the obstacle that is actually next", () => {
    const sim = emptyRun();
    expect(nextAction(sim)).toBeNull();
    place(sim, "branch", 700, 0);
    place(sim, "crate", 400, 1);
    expect(nextAction(sim)).toBe("jump");
    sim.hazards[1].passed = true;
    expect(nextAction(sim)).toBe("slide");
  });

  it("keeps speed within its limits and never lets it drop", () => {
    let previous = 0;
    for (let time = 0; time < 400_000; time += 500) {
      const speed = speedAt(time);
      expect(speed).toBeGreaterThanOrEqual(Math.max(previous, START_SPEED));
      expect(speed).toBeLessThanOrEqual(MAX_SPEED);
      previous = speed;
    }
    expect(previous).toBe(MAX_SPEED);
  });
});

describe("saved data", () => {
  const result = { score: 500, distance: 400, coins: 2, milestonePoints: 50, activeMs: 40_000 };

  it("keeps the V1 record apart from V2 scores", () => {
    const save = parseSave(null, "4200", "true");
    expect(save).toMatchObject({ best: 0, legacyBest: 4200, muted: true });
    expect(recordRun(save, result)).toMatchObject({ newBest: true, save: { best: 500, legacyBest: 4200 } });
  });

  it("survives damaged, negative, huge and unknown values", () => {
    for (const raw of ["", "{", "null", "[]", "42", '{"version":9,"best":5}']) expect(parseSave(raw).best).toBe(0);
    expect(parseSave(JSON.stringify({ version: 2, best: -5, recent: [null, "x"], effectsVolume: 9 }))).toMatchObject({ best: 0, recent: [], effectsVolume: 1 });
    expect(parseSave(JSON.stringify({ version: 2, best: 1e300 })).best).toBe(MAX_SCORE);
    for (const legacy of ["-3", "abc", "0", "1e9"]) expect(parseSave(null, legacy).legacyBest).toBeNull();
  });

  it("does not throw when storage is missing or refuses access", () => {
    expect(readSave()).toEqual({ ...DEFAULT_SAVE, recent: [] }); // no window in this environment
    expect(writeSave(DEFAULT_SAVE)).toBe(false);
  });

  it("records ties as completed runs, not new bests, and caps history", () => {
    let save = recordRun(parseSave(null), result).save;
    expect(recordRun(save, result).newBest).toBe(false);
    for (let i = 0; i < 9; i += 1) save = recordRun(save, result).save;
    expect(save.recent).toHaveLength(5);
    expect(resetRecords({ ...save, legacyBest: 9 })).toMatchObject({ best: 0, recent: [], legacyBest: 9 });
  });
});
