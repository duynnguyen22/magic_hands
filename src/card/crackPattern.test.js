import { describe, expect, it } from 'vitest';
import { CARD } from '../config.js';
import { CARD_TEMPLATES } from './templates.js';
import { crackPattern, photoCrack } from './crackPattern.js';

const { CRACK } = CARD.SCARE;
const inFace = ({ x, y }, z = CARD.FACE_ZONE) => x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1;
const allPoints = (p) => [...p.lines.flat(), ...p.chips.flat()];
const key = (p) => `${p.x},${p.y}`;
const isMain = (l) => l[0].x === CRACK.ORIGIN.x && l[0].y === CRACK.ORIGIN.y;

describe('crackPattern', () => {
  it('is the same crack every time (fixed seed)', () => {
    expect(crackPattern()).toEqual(crackPattern());
  });
  it('a different seed gives a different crack', () => {
    expect(crackPattern({ ...CRACK, SEED: CRACK.SEED + 1 })).not.toEqual(crackPattern());
  });
  it('has BRANCHES main lines starting at the impact point, each with at least 2 points', () => {
    const { lines } = crackPattern();
    expect(lines.filter(isMain)).toHaveLength(CRACK.BRANCHES);
    for (const line of lines) expect(line.length).toBeGreaterThanOrEqual(2);
  });
  it('every fork starts on a point of another line, and the default seed has forks', () => {
    const { lines } = crackPattern();
    const forks = lines.filter((l) => !isMain(l));
    expect(forks.length).toBeGreaterThan(0);
    for (const fork of forks) {
      const others = new Set(lines.filter((l) => l !== fork).flatMap((l) => l.map(key)));
      expect(others.has(key(fork[0]))).toBe(true);
    }
  });
  it('stays on the card and out of the face zone', () => {
    for (const p of allPoints(crackPattern())) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1);
      expect(inFace(p)).toBe(false);
    }
  });
  it('has CHIPS chips, each a polygon of at least 3 points', () => {
    const { chips } = crackPattern();
    expect(chips).toHaveLength(CRACK.CHIPS);
    for (const chip of chips) expect(chip.length).toBeGreaterThanOrEqual(3);
  });
});

describe('photoCrack', () => {
  it('a scare card photo has the finished, settled crack', () => {
    expect(photoCrack(CARD_TEMPLATES.surprise)).toEqual({ progress: 1, fallS: Infinity });
  });
  it.each(['classic', 'cozy', 'party'])('a %s photo has no crack', (id) => {
    expect(photoCrack(CARD_TEMPLATES[id])).toBeNull();
  });
});
