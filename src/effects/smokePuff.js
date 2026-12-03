/** Pure per-puff maths for chimney smoke: where a puff is, how big and how visible, at a given age. */

const PEAK_OPACITY = 0.55;   // most opaque a puff gets, halfway through its life
const START_SCALE = 0.35;    // world size of a fresh puff at the chimney
const END_SCALE = 1.2;       // world size when it has faded out
const SWAY = 0.25;           // sideways sway amplitude (world units) at the end of a puff's life
const SWAY_RAD_PER_S = 1.5;  // how fast the sway swings
const DRIFT_PER_S = 0.1;     // steady sideways drift, as if a light breeze blew

/**
 * @typedef {{ dx: number, dy: number, scale: number, opacity: number }} PuffState
 * Offset from the chimney top (world units), sprite size and opacity (0..1).
 */

/**
 * Writes a puff's state at `age` into `out` (no allocation) and returns it.
 * @param {number} age s since the puff left the chimney
 * @param {number} lifeS s until it has faded out
 * @param {number} riseSpeed world units/s
 * @param {PuffState} out
 * @returns {PuffState} `out`
 */
export function puffState(age, lifeS, riseSpeed, out) {
  const k = Math.min(1, Math.max(0, age / lifeS));
  out.dx = SWAY * k * Math.sin(age * SWAY_RAD_PER_S) + DRIFT_PER_S * age;
  out.dy = riseSpeed * age;
  out.scale = START_SCALE + (END_SCALE - START_SCALE) * k;
  out.opacity = PEAK_OPACITY * Math.sin(Math.PI * k);
  return out;
}
