import { describe, expect, it } from 'vitest';
import { GAME } from '../config.js';
import { itemTarget, matchesTarget, pickTarget } from './rushTargets.js';

/** rng that returns the given values in turn, then repeats the last. */
const seq = (...values) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};
const NO_BONUS = 0.99; // above BONUS_CHANCE
const BONUS = 0.01;    // below BONUS_CHANCE
const LATE = { elapsedS: 30, lastBonusS: -Infinity, lastBlizzardS: -Infinity };
const PICK_BLIZZARD = 0.99; // last of BONUS_KINDS

describe('pickTarget', () => {
  it('picks an item target', () => {
    const t = pickTarget({ previous: null, ...LATE, rng: seq(NO_BONUS, 0) });
    expect(t).toEqual({ kind: 'item', item: GAME.ITEMS[0], isBonus: false });
  });

  it('never repeats the previous item', () => {
    const previous = { kind: 'item', item: 'tree', isBonus: false };
    for (let i = 0; i < 20; i++) {
      const t = pickTarget({ previous, ...LATE, rng: seq(NO_BONUS, i / 20) });
      expect(t.item).not.toBe('tree');
    }
  });

  it('can pick every item', () => {
    const seen = new Set();
    for (let i = 0; i < 50; i++) seen.add(pickTarget({ previous: null, ...LATE, rng: seq(NO_BONUS, i / 50) }).item);
    expect([...seen].sort()).toEqual([...GAME.ITEMS].sort());
  });

  it('picks a bonus when the dice say so', () => {
    expect(pickTarget({ previous: null, ...LATE, rng: seq(BONUS, 0) })).toEqual({ kind: 'hearts', item: null, isBonus: true });
    expect(pickTarget({ previous: null, ...LATE, rng: seq(BONUS, 0.99) }).kind).toBe('blizzard');
  });

  it('gives no bonus in the first seconds of a round', () => {
    const t = pickTarget({ previous: null, elapsedS: 4, lastBonusS: -Infinity, rng: seq(BONUS, 0) });
    expect(t.kind).toBe('item');
  });

  it('keeps bonuses at least BONUS_GAP_S apart', () => {
    expect(pickTarget({ previous: null, elapsedS: 20, lastBonusS: 13, rng: seq(BONUS, 0) }).kind).toBe('item');
    expect(pickTarget({ previous: null, elapsedS: 21, lastBonusS: 13, rng: seq(BONUS, 0) }).kind).toBe('hearts');
  });

  it('gives no blizzard target while the wipe cooldown from the last blizzard still runs', () => {
    const recent = { previous: null, elapsedS: 30, lastBonusS: -Infinity, lastBlizzardS: 30 - GAME.BLIZZARD_REST_S + 1 };
    expect(pickTarget({ ...recent, rng: seq(BONUS, PICK_BLIZZARD) }).kind).toBe('hearts');
  });

  it('allows a blizzard target once that cooldown is over', () => {
    const rested = { previous: null, elapsedS: 30, lastBonusS: -Infinity, lastBlizzardS: 30 - GAME.BLIZZARD_REST_S };
    expect(pickTarget({ ...rested, rng: seq(BONUS, PICK_BLIZZARD) }).kind).toBe('blizzard');
  });
});

describe('matchesTarget', () => {
  it('matches an item target by the spawned item, and a bonus by its move', () => {
    expect(matchesTarget(itemTarget('tree'), { type: 'spawn', item: 'tree' })).toBe(true);
    expect(matchesTarget(itemTarget('tree'), { type: 'spawn', item: 'gift' })).toBe(false);
    expect(matchesTarget({ kind: 'hearts', item: null, isBonus: true }, { type: 'hearts' })).toBe(true);
    expect(matchesTarget({ kind: 'hearts', item: null, isBonus: true }, { type: 'blizzard' })).toBe(false);
  });
});
