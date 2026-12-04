/** Seeds are unsigned 32-bit integers: 0 … 2³² − 1. */
const SEED_RANGE = 2 ** 32;

/**
 * A repeatable random number generator: the same seed always gives the same numbers, so a
 * challenge link can replay the round it came from. Mulberry32 (the constants are the algorithm's).
 * @param {number} seed  any number; read as an unsigned 32-bit integer
 * @returns {() => number}  0 ≤ value < 1
 */
export function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / SEED_RANGE;
  };
}

/**
 * A fresh seed for a round nobody challenged.
 * @param {() => number} [rng]
 * @returns {number}
 */
export const randomSeed = (rng = Math.random) => Math.floor(rng() * SEED_RANGE) >>> 0;
