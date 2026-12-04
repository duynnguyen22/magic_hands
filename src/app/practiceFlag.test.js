import { describe, expect, it } from 'vitest';
import { hasPracticed, markPracticed } from './practiceFlag.js';

const memoryStorage = () => {
  const data = {};
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};
const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };

describe('practiceFlag', () => {
  it('has not practiced at first, then remembers it', () => {
    const storage = memoryStorage();
    expect(hasPracticed(storage)).toBe(false);
    markPracticed(storage);
    expect(hasPracticed(storage)).toBe(true);
  });

  it('tolerates blocked storage: counts as practiced, so nobody is stuck practising every round', () => {
    expect(hasPracticed(throwing)).toBe(true);
    expect(() => markPracticed(throwing)).not.toThrow();
  });
});
