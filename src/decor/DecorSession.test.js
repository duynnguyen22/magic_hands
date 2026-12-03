import { describe, expect, it } from 'vitest';
import { DecorSession } from './DecorSession.js';

/** A tiny yard: a tree with a star on it, and two candy canes. */
const SPOTS = Object.freeze([
  { id: 'tree', item: 'tree', x: 0.7, lift: 0, size: 1 },
  { id: 'star', item: 'star', x: 0.7, lift: 3, size: 0.6, base: 'tree' },
  { id: 'candy-l', item: 'candy', x: 0.4, lift: 0, size: 0.7 },
  { id: 'candy-r', item: 'candy', x: 0.5, lift: 0, size: 0.7 },
]);

describe('DecorSession', () => {
  it('fills spots in layout order for a kind', () => {
    const s = new DecorSession(SPOTS);
    expect(s.place('candy')?.id).toBe('candy-l');
    expect(s.place('candy')?.id).toBe('candy-r');
    expect(s.place('candy')).toBeNull();
    expect(s.filledIds).toEqual(['candy-l', 'candy-r']);
  });

  it('refuses a stacked spot until its base is filled', () => {
    const s = new DecorSession(SPOTS);
    expect(s.hasBase('star')).toBe(false);
    expect(s.place('star')).toBeNull();
    s.place('tree');
    expect(s.hasBase('star')).toBe(true);
    expect(s.place('star')?.id).toBe('star');
  });

  it('reports a free kind as having a base when no spot waits on one', () => {
    const s = new DecorSession(SPOTS);
    expect(s.hasBase('candy')).toBe(true);
    expect(s.hasBase('nope')).toBe(true); // nothing to wait for; place() answers null anyway
  });

  it('hints the first free spot whose base is filled', () => {
    const s = new DecorSession(SPOTS);
    expect(s.nextSpot?.id).toBe('tree');
    s.place('tree');
    expect(s.nextSpot?.id).toBe('star');
    s.place('candy');
    expect(s.nextSpot?.id).toBe('star');
  });

  it('skips a stacked spot in the hint while its base is empty', () => {
    const s = new DecorSession([SPOTS[1], SPOTS[0]]); // star listed before tree
    expect(s.nextSpot?.id).toBe('tree');
  });

  it('is complete once every spot is filled, and empty after reset', () => {
    const s = new DecorSession(SPOTS);
    ['tree', 'star', 'candy', 'candy'].forEach((k) => s.place(k));
    expect(s.isComplete).toBe(true);
    expect(s.nextSpot).toBeNull();
    s.reset();
    expect(s.isComplete).toBe(false);
    expect(s.filledIds).toEqual([]);
    expect(s.nextSpot?.id).toBe('tree');
  });

  it('defaults to the real yard layout', () => {
    expect(new DecorSession().nextSpot?.item).toBe('tree');
  });
});
