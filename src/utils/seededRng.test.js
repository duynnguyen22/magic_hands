import { describe, expect, it } from 'vitest';
import { seededRng } from './seededRng.js';

const take = (rng, n) => Array.from({ length: n }, () => rng());

describe('seededRng', () => {
  it('gives the same sequence for the same seed', () => {
    expect(take(seededRng(1234), 20)).toEqual(take(seededRng(1234), 20));
  });

  it('gives different sequences for different seeds', () => {
    expect(take(seededRng(1234), 20)).not.toEqual(take(seededRng(1235), 20));
  });

  it('stays in [0, 1)', () => {
    for (const value of take(seededRng(0), 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('treats the seed as an unsigned 32-bit integer', () => {
    expect(take(seededRng(2 ** 32 + 5), 5)).toEqual(take(seededRng(5), 5));
  });
});
