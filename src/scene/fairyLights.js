/** Pure placement of fairy lights spiralled around pine cones (cone centre, radius 0.9·s, height 3·s). */

const CONE_RADIUS = 0.9;   // pine cone radius at scale 1 (scene/hills.js PINE_RADIUS)
const CONE_HALF_H = 1.5;   // half the pine cone height at scale 1
const LOW = 0.85;          // the spiral starts this fraction of the half-height below the centre …
const HIGH = 0.8;          // … and ends this fraction above it, short of the tip
const TURNS = 3.5;         // times the string wraps around a tree
const OUTSET = 0.05;       // lights sit just outside the surface so the cone never hides the front ones

/**
 * Spreads `count` lights evenly over `pines`, each tree wrapped bottom to top in a spiral.
 * @param {{ x: number, y: number, z: number, s: number }[]} pines  cone centres and scales
 * @param {number} count
 * @returns {Float32Array} xyz per light
 */
export function fairyLightPositions(pines, count) {
  const out = new Float32Array(count * 3);
  const perPine = Math.ceil(count / pines.length);
  for (let i = 0; i < count; i++) {
    const pine = pines[Math.floor(i / perPine)];
    const k = i % perPine;
    const f = perPine > 1 ? k / (perPine - 1) : 0; // 0 at the bottom of the string, 1 at its top
    const halfH = CONE_HALF_H * pine.s;
    const y = pine.y - LOW * halfH + f * (LOW + HIGH) * halfH;
    const coneFraction = (y - (pine.y - halfH)) / (2 * halfH); // 0 at the base, 1 at the tip
    const r = CONE_RADIUS * pine.s * (1 - coneFraction) + OUTSET;
    const angle = f * TURNS * 2 * Math.PI;
    out.set([pine.x + r * Math.cos(angle), y, pine.z + r * Math.sin(angle)], i * 3);
  }
  return out;
}

/**
 * The `n` pines whose x is closest to `x`, nearest first.
 * @template {{ x: number }} T
 * @param {T[]} pines
 * @param {number} x
 * @param {number} n
 * @returns {T[]}
 */
export function nearestPines(pines, x, n) {
  return [...pines].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, n);
}
