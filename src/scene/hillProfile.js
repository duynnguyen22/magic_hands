import { clamp } from '../utils/math.js';

/** Bump k's waves across the width: (k + 1) × a random factor in this range, so later bumps are finer. */
const CYCLES_MIN = 0.6;
const CYCLES_MAX = 1.3;
/** A bump's relative amplitude falls in this range (normalising rescales the sum anyway). */
const AMP_MIN = 0.5;
const AMP_MAX = 1;
const TAU = Math.PI * 2;

/**
 * A rolling ridge line: `segments + 1` points, x evenly spaced across `width` (centred on 0),
 * y a sum of `bumps` sine waves stretched to fill 0..height exactly. Same rng seed, same ridge.
 * @param {{ width: number, height: number, bumps: number, segments: number, rng: () => number }} opts
 * @returns {Float32Array} [x0, y0, x1, y1, …]
 */
export function hillProfile({ width, height, bumps, segments, rng }) {
  const waves = pickWaves(bumps, width, rng);
  const raw = new Float64Array(segments + 1);
  const out = new Float32Array((segments + 1) * 2);
  for (let i = 0; i <= segments; i++) {
    const x = (i / segments) * width - width / 2;
    out[i * 2] = x;
    raw[i] = waves.reduce((sum, w) => sum + w.amp * Math.sin(w.k * x + w.phase), 0);
  }
  normalise(raw, height, out);
  return out;
}

function pickWaves(bumps, width, rng) {
  const waves = [];
  for (let k = 0; k < bumps; k++) {
    const cycles = (k + 1) * (CYCLES_MIN + rng() * (CYCLES_MAX - CYCLES_MIN));
    waves.push({
      k: (TAU * cycles) / width,
      phase: rng() * TAU,
      amp: AMP_MIN + rng() * (AMP_MAX - AMP_MIN),
    });
  }
  return waves;
}

/** Min-max stretch raw heights into [0, height], written into the odd slots of `out`. */
function normalise(raw, height, out) {
  let min = Infinity;
  let max = -Infinity;
  for (const y of raw) {
    min = Math.min(min, y);
    max = Math.max(max, y);
  }
  const range = max - min;
  for (let i = 0; i < raw.length; i++) {
    // A flat line (no bumps) has no range to stretch: it lies on the floor.
    out[i * 2 + 1] = range > 0 ? clamp(((raw[i] - min) / range) * height, 0, height) : 0;
  }
}

/**
 * The ridge height at `x`: linear between neighbouring points, the end height beyond either end.
 * @param {Float32Array} profile  from {@link hillProfile} (x ascending)
 * @param {number} x
 * @returns {number}
 */
export function heightAt(profile, x) {
  const last = profile.length - 2;
  if (x <= profile[0]) return profile[1];
  if (x >= profile[last]) return profile[last + 1];
  let i = 0;
  while (profile[i + 2] < x) i += 2;
  const x0 = profile[i];
  const t = (x - x0) / (profile[i + 2] - x0);
  return profile[i + 1] + t * (profile[i + 3] - profile[i + 1]);
}
