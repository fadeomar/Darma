/**
 * Scoring for Endless Runner V2.
 *
 * The total is always derived from two independent counters, so a coin can never
 * be absorbed by distance (the V1 bug) and nothing can be awarded twice.
 */

export const COIN_POINTS = 25;
export const MILESTONE_METRES = 250;
export const MILESTONE_POINTS = 50;

export type ScoreBreakdown = {
  distancePoints: number;
  coinPoints: number;
  milestonePoints: number;
  milestones: number;
  total: number;
};

function count(value: number) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function scoreRun(distanceMetres: number, coins: number): ScoreBreakdown {
  const distancePoints = count(distanceMetres);
  const coinPoints = count(coins) * COIN_POINTS;
  const milestones = Math.floor(distancePoints / MILESTONE_METRES);
  const milestonePoints = milestones * MILESTONE_POINTS;
  return {
    distancePoints,
    coinPoints,
    milestonePoints,
    milestones,
    total: distancePoints + coinPoints + milestonePoints,
  };
}
