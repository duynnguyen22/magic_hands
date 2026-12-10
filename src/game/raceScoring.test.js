import { describe, expect, it } from 'vitest';
import { RACE } from '../config.js';
import { isDoubleTime, nextStreaks, racePoints } from './raceScoring.js';

const RULES = { ...RACE, POINTS: 1, BONUS_POINTS: 3, DOUBLE_S: 15, DOUBLE_FACTOR: 2, STREAK_AT: 3, STREAK_BONUS: 1 };

describe('raceScoring', () => {
  it('doubles in the last DOUBLE_S seconds of normal time only', () => {
    expect(isDoubleTime(16, RULES)).toBe(false);
    expect(isDoubleTime(15, RULES)).toBe(true);
    expect(isDoubleTime(0.1, RULES)).toBe(true);
    expect(isDoubleTime(0, RULES)).toBe(false);
  });

  it('scores items, bonuses and doubles', () => {
    expect(racePoints({ isBonus: false, isDouble: false, streak: 1 }, RULES)).toEqual({ points: 1, streakBonus: 0 });
    expect(racePoints({ isBonus: true, isDouble: false, streak: 1 }, RULES)).toEqual({ points: 3, streakBonus: 0 });
    expect(racePoints({ isBonus: true, isDouble: true, streak: 1 }, RULES)).toEqual({ points: 6, streakBonus: 0 });
  });

  it('adds the streak bonus on every STREAK_AT-th point in a row', () => {
    expect(racePoints({ isBonus: false, isDouble: false, streak: 3 }, RULES)).toEqual({ points: 2, streakBonus: 1 });
    expect(racePoints({ isBonus: false, isDouble: false, streak: 4 }, RULES).streakBonus).toBe(0);
    expect(racePoints({ isBonus: false, isDouble: true, streak: 6 }, RULES)).toEqual({ points: 3, streakBonus: 1 });
  });

  it("grows the scorer's streak and breaks the others'", () => {
    expect(nextStreaks([2, 0], 0)).toEqual([3, 0]);
    expect(nextStreaks([3, 0], 1)).toEqual([0, 1]);
  });
});
