/**
 * Test-only player. It uses the same inputs as a person, with a configurable
 * timing error, to prove hazards can be cleared and to keep long performance
 * runs alive. The game loads it only in development or QA builds.
 */
import {
  HAZARDS,
  JUMP_APEX_MS,
  PLAYER_SLIDE,
  PLAYER_X,
  pressDown,
  pressJump,
  releaseDown,
  type RunnerSim,
  type RunnerSimEvent,
} from "./runnerSim";

/** `errorMs` returns how early (negative) or late (positive) this move is made. */
export function createAutopilot(errorMs: () => number = () => 0) {
  let handled = 0;
  let sliding = 0;
  let error = 0;
  let errorFor = 0;

  return (sim: RunnerSim, emit: (event: RunnerSimEvent) => void) => {
    let next = null as RunnerSim["hazards"][number] | null;
    for (const hazard of sim.hazards) {
      if (!hazard.active || hazard.passed || hazard.hit) continue;
      if (!next || hazard.x < next.x) next = hazard;
    }

    if (sliding && (!next || next.id !== sliding)) {
      releaseDown(sim);
      sliding = 0;
    }
    if (!next || next.id === handled) return;
    if (errorFor !== next.id) {
      errorFor = next.id;
      error = errorMs();
    }

    const spec = HAZARDS[next.kind];
    const centreMs = ((next.x - PLAYER_X) / sim.speed) * 1000;
    if (spec.action === "jump") {
      if (centreMs > JUMP_APEX_MS - error) return;
      handled = next.id;
      pressJump(sim);
      return;
    }
    const edgeMs = centreMs - ((spec.width + PLAYER_SLIDE.width) / 2 / sim.speed) * 1000;
    if (edgeMs > 90 - error) return;
    handled = next.id;
    sliding = next.id;
    pressDown(sim, emit);
  };
}
