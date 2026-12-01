import { describe, expect, it } from 'vitest';
import { multiplierFor, pointsFor, timeLimitS } from './rushScoring.js';

describe('multiplierFor', () => {
  it.each([[0, 1], [2, 1], [3, 2], [5, 2], [6, 3], [9, 3], [10, 4], [40, 4]])('streak %i → x%i', (streak, mult) => {
    expect(multiplierFor(streak)).toBe(mult);
  });
});

describe('timeLimitS', () => {
  it('starts at 3 s and shrinks 0.15 s per streak step', () => {
    expect(timeLimitS(0)).toBeCloseTo(3);
    expect(timeLimitS(4)).toBeCloseTo(2.4);
  });

  it('never goes below 1.2 s', () => {
    expect(timeLimitS(12)).toBeCloseTo(1.2);
    expect(timeLimitS(100)).toBeCloseTo(1.2);
  });

  it('gives bonus targets a fixed 4 s', () => {
    expect(timeLimitS(0, true)).toBe(4);
    expect(timeLimitS(50, true)).toBe(4);
  });
});

describe('pointsFor', () => {
  it('gives 100 plus a speed bonus scaled by time left', () => {
    expect(pointsFor({ remainingS: 3, limitS: 3, streak: 1, isBonus: false })).toBe(200);
    expect(pointsFor({ remainingS: 1.5, limitS: 3, streak: 1, isBonus: false })).toBe(150);
    expect(pointsFor({ remainingS: 0, limitS: 3, streak: 1, isBonus: false })).toBe(100);
  });

  it('applies the streak multiplier', () => {
    expect(pointsFor({ remainingS: 0, limitS: 3, streak: 3, isBonus: false })).toBe(200);
    expect(pointsFor({ remainingS: 0, limitS: 3, streak: 10, isBonus: false })).toBe(400);
  });

  it('triples bonus targets', () => {
    expect(pointsFor({ remainingS: 0, limitS: 4, streak: 1, isBonus: true })).toBe(300);
  });

  it('never rewards negative time', () => {
    expect(pointsFor({ remainingS: -1, limitS: 3, streak: 1, isBonus: false })).toBe(100);
  });
});
