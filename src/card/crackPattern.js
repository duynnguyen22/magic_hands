import { CARD } from '../config.js';
import { seededRng } from '../utils/seededRng.js';

/** @typedef {{ x: number, y: number }} CardPoint */
/** @typedef {{ lines: CardPoint[][], chips: CardPoint[][] }} CrackPattern */
/** @typedef {{ progress: number, fallS: number }} CrackState  progress 0..1 of the growth; fallS seconds since the impact (Infinity = settled) */

// Coordinates are rounded so a fork's first point equals its parent's point exactly.
const DECIMALS = 4;
// A step is 60-100 % of the even split of MAX_LEN, so cracks are uneven.
const STEP_MIN = 0.6;
const STEP_VAR = 0.4;
// A fork leaves its parent at this angle (radians, min + up to var), either side.
const FORK_TURN_MIN = 0.4;
const FORK_TURN_VAR = 0.6;
// A fork is this many segments long.
const FORK_SEGMENTS = 2;
// Chips sit within this distance above and below the impact point.
const CHIP_SPREAD_Y = 0.08;

const round = (v) => Number(v.toFixed(DECIMALS));
const pt = (x, y) => ({ x: round(x), y: round(y) });
const onCard = ({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
const inFace = ({ x, y }, z) => x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1;

/**
 * Walks a jittery line from `start`, stopping before any step that leaves the card or enters the face zone.
 * @returns {{ points: CardPoint[], angles: number[] }}  angles[i] is the heading of the step into points[i + 1]
 */
function walk(start, angle, segments, stepLen, jitter, faceZone, rng) {
  const points = [start];
  const angles = [];
  let heading = angle;
  for (let i = 0; i < segments; i += 1) {
    heading += (rng() * 2 - 1) * jitter;
    const len = stepLen * (STEP_MIN + STEP_VAR * rng());
    const last = points[points.length - 1];
    const next = pt(last.x + Math.cos(heading) * len, last.y + Math.sin(heading) * len);
    if (!onCard(next) || inFace(next, faceZone)) break;
    points.push(next);
    angles.push(heading);
  }
  return { points, angles };
}

/** One fork leaving an inner point of a main line, or null when the line has none or the fork is too short. */
function fork(main, crack, faceZone, rng) {
  const inner = main.points.length - 2; // points 1..length-2 are inner
  if (inner < 1) return null;
  const at = 1 + Math.floor(rng() * inner);
  const side = rng() < 0.5 ? -1 : 1;
  const angle = main.angles[at - 1] + side * (FORK_TURN_MIN + FORK_TURN_VAR * rng());
  const { points } = walk(main.points[at], angle, FORK_SEGMENTS, crack.MAX_LEN / crack.SEGMENTS, crack.JITTER, faceZone, rng);
  return points.length >= 2 ? points : null;
}

/** Small triangles on the border band beside the impact. */
function makeChips(crack, rng) {
  const { ORIGIN, CHIPS, CHIP_SIZE } = crack;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  return Array.from({ length: CHIPS }, () => {
    const cx = 1 - rng() * 2 * CHIP_SIZE;
    const cy = ORIGIN.y + (rng() * 2 - 1) * CHIP_SPREAD_Y;
    const turn = rng() * Math.PI * 2;
    return Object.freeze([0, 1, 2].map((k) => {
      const a = turn + (k * Math.PI * 2) / 3;
      return Object.freeze(pt(clamp01(cx + Math.cos(a) * CHIP_SIZE), clamp01(cy + Math.sin(a) * CHIP_SIZE)));
    }));
  });
}

/**
 * The crack that spreads from the impact point: main lines fanning into the card, a few forks, and border chips.
 * Seeded, so the live view and every photo draw the same crack. Lines never enter the face zone.
 * @param {typeof CARD.SCARE.CRACK} [crack]
 * @param {typeof CARD.FACE_ZONE} [faceZone]
 * @returns {CrackPattern}
 */
export function crackPattern(crack = CARD.SCARE.CRACK, faceZone = CARD.FACE_ZONE) {
  const rng = seededRng(crack.SEED);
  const origin = pt(crack.ORIGIN.x, crack.ORIGIN.y);
  const stepLen = crack.MAX_LEN / crack.SEGMENTS;
  const lines = [];
  for (let i = 0; i < crack.BRANCHES; i += 1) {
    // Even spread over the half circle that points away from the right edge (up the border, into the picture, down).
    const angle = Math.PI / 2 + (Math.PI * (i + 0.5)) / crack.BRANCHES;
    const main = walk(origin, angle, crack.SEGMENTS, stepLen, crack.JITTER, faceZone, rng);
    lines.push(Object.freeze(main.points));
    if (rng() < crack.FORK_CHANCE) {
      const branch = fork(main, crack, faceZone, rng);
      if (branch) lines.push(Object.freeze(branch));
    }
  }
  return Object.freeze({ lines: Object.freeze(lines), chips: Object.freeze(makeChips(crack, rng)) });
}

/**
 * The crack state for a card's photo: a Surprise! (scare) card shows the finished, settled crack; others have none.
 * @param {{ finale?: string }} template
 * @returns {CrackState | null}
 */
export function photoCrack(template) {
  return template.finale === 'scare' ? { progress: 1, fallS: Infinity } : null;
}
