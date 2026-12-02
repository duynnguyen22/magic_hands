import { describe, expect, it } from 'vitest';
import { DECOR_SPOTS } from './decorLayout.js';
import { ITEM_CATALOG } from '../items/catalog.js';

/** How many of each kind the finished yard holds. */
const COUNTS = { tree: 1, star: 1, snowman: 1, hat: 1, candy: 2, gift: 2 };

describe('DECOR_SPOTS', () => {
  it('holds the eight pieces of the yard, each a catalog item', () => {
    expect(DECOR_SPOTS).toHaveLength(8);
    const counts = {};
    for (const s of DECOR_SPOTS) counts[s.item] = (counts[s.item] ?? 0) + 1;
    expect(counts).toEqual(COUNTS);
    for (const s of DECOR_SPOTS) expect(ITEM_CATALOG[s.item]).toBeDefined();
  });

  it('has unique ids, stays on screen and above the ground', () => {
    expect(new Set(DECOR_SPOTS.map((s) => s.id)).size).toBe(DECOR_SPOTS.length);
    for (const s of DECOR_SPOTS) {
      expect(s.x).toBeGreaterThanOrEqual(0.05);
      expect(s.x).toBeLessThanOrEqual(0.95);
      expect(s.lift).toBeGreaterThanOrEqual(0);
      expect(s.size).toBeGreaterThan(0);
    }
  });

  it('stacks the star on the tree and the hat on the snowman', () => {
    const byId = Object.fromEntries(DECOR_SPOTS.map((s) => [s.id, s]));
    for (const s of DECOR_SPOTS.filter((s) => s.base)) {
      expect(byId[s.base]).toBeDefined();
      expect(byId[s.base].item).not.toBe(s.item);
      expect(s.lift).toBeGreaterThan(0);
    }
    expect(byId.star.base).toBe('tree');
    expect(byId.hat.base).toBe('snowman');
  });

  it('is frozen', () => {
    expect(Object.isFrozen(DECOR_SPOTS)).toBe(true);
    expect(Object.isFrozen(DECOR_SPOTS[0])).toBe(true);
  });
});
