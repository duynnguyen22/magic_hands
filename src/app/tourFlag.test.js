import { describe, expect, it } from 'vitest';
import { hasToured, markToured } from './tourFlag.js';
const memoryStorage = () => {
  const data = {};
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};
const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
describe('tourFlag', () => {
  it('has not toured at first, then remembers it', () => {
    const storage = memoryStorage();
    expect(hasToured(storage)).toBe(false);
    markToured(storage);
    expect(hasToured(storage)).toBe(true);
  });
  it('tolerates blocked storage: counts as toured, so the tour never nags every visit', () => {
    expect(hasToured(throwing)).toBe(true);
    expect(() => markToured(throwing)).not.toThrow();
  });
});
