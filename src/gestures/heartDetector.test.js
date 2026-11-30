import { describe, expect, it } from 'vitest';
import { heartCenter, isHandHeart } from './heartDetector.js';

const ASPECT = 4 / 3;

/** 21 landmarks; unspecified ones sit on the wrist. */
function hand(points) {
  const lm = Array.from({ length: 21 }, () => ({ ...points[0], z: 0 }));
  for (const [i, p] of Object.entries(points)) lm[i] = { ...p, z: 0 };
  return lm;
}
const P = (x, y) => ({ x, y });

// Indices: 0 wrist, 3 thumb IP, 4 thumb tip, 7 index DIP, 8 index tip, 9 middle MCP, 12 middle tip
const poses = {
  perfectHeart: [
    hand({ 0: P(0.40, 0.80), 9: P(0.42, 0.62), 8: P(0.49, 0.45), 12: P(0.48, 0.47), 7: P(0.47, 0.47), 4: P(0.49, 0.70), 3: P(0.47, 0.72) }),
    hand({ 0: P(0.60, 0.80), 9: P(0.58, 0.62), 8: P(0.51, 0.45), 12: P(0.52, 0.47), 7: P(0.53, 0.47), 4: P(0.51, 0.70), 3: P(0.53, 0.72) }),
  ],
  sloppyHeart: [
    hand({ 0: P(0.38, 0.80), 9: P(0.41, 0.63), 8: P(0.45, 0.48), 12: P(0.47, 0.46), 7: P(0.45, 0.50), 4: P(0.46, 0.68), 3: P(0.45, 0.71) }),
    hand({ 0: P(0.62, 0.80), 9: P(0.59, 0.63), 8: P(0.56, 0.48), 12: P(0.53, 0.46), 7: P(0.55, 0.50), 4: P(0.55, 0.68), 3: P(0.56, 0.71) }),
  ],
  palmsApart: [
    hand({ 0: P(0.25, 0.80), 9: P(0.25, 0.60), 8: P(0.22, 0.40), 12: P(0.25, 0.38), 7: P(0.22, 0.45), 4: P(0.33, 0.65), 3: P(0.31, 0.68) }),
    hand({ 0: P(0.75, 0.80), 9: P(0.75, 0.60), 8: P(0.78, 0.40), 12: P(0.75, 0.38), 7: P(0.78, 0.45), 4: P(0.67, 0.65), 3: P(0.69, 0.68) }),
  ],
  prayer: [
    hand({ 0: P(0.49, 0.80), 9: P(0.49, 0.60), 8: P(0.495, 0.40), 12: P(0.495, 0.38), 7: P(0.495, 0.45), 4: P(0.495, 0.62), 3: P(0.495, 0.66) }),
    hand({ 0: P(0.51, 0.80), 9: P(0.51, 0.60), 8: P(0.505, 0.40), 12: P(0.505, 0.38), 7: P(0.505, 0.45), 4: P(0.505, 0.62), 3: P(0.505, 0.66) }),
  ],
  upsideDown: [
    hand({ 0: P(0.40, 0.30), 9: P(0.42, 0.48), 8: P(0.49, 0.65), 12: P(0.48, 0.63), 7: P(0.47, 0.63), 4: P(0.49, 0.40), 3: P(0.47, 0.38) }),
    hand({ 0: P(0.60, 0.30), 9: P(0.58, 0.48), 8: P(0.51, 0.65), 12: P(0.52, 0.63), 7: P(0.53, 0.63), 4: P(0.51, 0.40), 3: P(0.53, 0.38) }),
  ],
};

describe('isHandHeart', () => {
  it.each([
    ['a neat heart', poses.perfectHeart],
    ['a sloppy heart where the middle fingers meet', poses.sloppyHeart],
  ])('accepts %s', (_, [a, b]) => {
    expect(isHandHeart(a, b, ASPECT)).toBe(true);
  });

  it.each([
    ['two open palms far apart', poses.palmsApart],
    ['prayer hands (wrists together)', poses.prayer],
    ['an upside-down heart (thumbs on top)', poses.upsideDown],
  ])('rejects %s', (_, [a, b]) => {
    expect(isHandHeart(a, b, ASPECT)).toBe(false);
  });

  it('is order independent', () => {
    const [a, b] = poses.sloppyHeart;
    expect(isHandHeart(b, a, ASPECT)).toBe(true);
  });

  it('respects a stricter TOUCH threshold', () => {
    const [a, b] = poses.sloppyHeart;
    expect(isHandHeart(a, b, ASPECT, { TOUCH: 0.1, ABOVE: 0.05, APART: 0.45 })).toBe(false);
  });
});

describe('heartCenter', () => {
  it('averages the index and thumb tips', () => {
    const [a, b] = poses.perfectHeart;
    const c = heartCenter(a, b);
    expect(c.x).toBeCloseTo(0.5);
    expect(c.y).toBeCloseTo(0.575);
  });
});
