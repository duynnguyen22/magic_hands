/*
 * Pure maths for the shooting star: when the next one comes and where it is mid-flight.
 * No three.js; the caller passes the rng and reuses the `out` object every frame.
 */

/**
 * Quiet time before the next shooting star.
 * @param {() => number} rng  returns 0..1 (exclusive of 1)
 * @param {number} minS
 * @param {number} maxS
 * @returns {number} seconds in [minS, maxS)
 */
export function nextShootingDelayS(rng, minS, maxS) {
  return minS + rng() * (maxS - minS);
}

/**
 * Position and brightness of a streak along a straight path. It fades in and out
 * (sin of π·progress), so it never pops on or off.
 * @template {{ x: number, y: number, z: number, alpha: number }} T
 * @param {number} progress  0 at the start, 1 at the end (clamped)
 * @param {{ x: number, y: number, z: number }} start
 * @param {{ x: number, y: number, z: number }} end
 * @param {T} out  written in place
 * @returns {T} `out`
 */
export function shootingStarAt(progress, start, end, out) {
  const p = Math.min(1, Math.max(0, progress));
  out.x = start.x + (end.x - start.x) * p;
  out.y = start.y + (end.y - start.y) * p;
  out.z = start.z + (end.z - start.z) * p;
  out.alpha = Math.sin(Math.PI * p);
  return out;
}
