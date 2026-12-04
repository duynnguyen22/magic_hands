import { describe, it, expect } from 'vitest';
import { puffState } from './smokePuff.js';

const LIFE_S = 4;
const RISE = 0.5;
const fresh = () => ({ dx: NaN, dy: NaN, scale: NaN, opacity: NaN });

describe('puffState', () => {
  it('starts invisible at the chimney', () => {
    const s = puffState(0, LIFE_S, RISE, fresh());
    expect(s.opacity).toBeCloseTo(0);
    expect(s.dy).toBe(0);
    expect(s.dx).toBeCloseTo(0);
  });

  it('is most opaque halfway, having risen rise × age', () => {
    const half = puffState(LIFE_S / 2, LIFE_S, RISE, fresh());
    expect(half.dy).toBeCloseTo(RISE * LIFE_S / 2);
    for (const age of [0.5, 1, 1.5, 2.5, 3, 3.5]) {
      expect(puffState(age, LIFE_S, RISE, fresh()).opacity).toBeLessThan(half.opacity);
    }
  });

  it('has faded out at the end of its life', () => {
    expect(puffState(LIFE_S, LIFE_S, RISE, fresh()).opacity).toBeCloseTo(0);
  });

  it('grows as it ages', () => {
    let last = -Infinity;
    for (let age = 0; age <= LIFE_S; age += 0.5) {
      const { scale } = puffState(age, LIFE_S, RISE, fresh());
      expect(scale).toBeGreaterThan(last);
      last = scale;
    }
  });

  it('writes into and returns the same out object', () => {
    const out = fresh();
    expect(puffState(1, LIFE_S, RISE, out)).toBe(out);
    expect(Number.isFinite(out.dx + out.dy + out.scale + out.opacity)).toBe(true);
  });
});
