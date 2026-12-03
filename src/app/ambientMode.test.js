import { describe, it, expect } from 'vitest';
import { isAmbientActive, wrapTime } from './ambientMode.js';

describe('isAmbientActive', () => {
  it('runs the moving sky in free play', () => {
    expect(isAmbientActive({ cardPhase: 'off', isGameActive: false })).toBe(true);
  });

  it('stops it during Gesture Rush', () => {
    expect(isAmbientActive({ cardPhase: 'off', isGameActive: true })).toBe(false);
  });

  it('stops it in every card phase, so Hide me photos have no half-drawn aurora', () => {
    for (const cardPhase of ['building', 'celebrating', 'countdown', 'capturing', 'preview']) {
      expect(isAmbientActive({ cardPhase, isGameActive: false })).toBe(false);
    }
  });
});

describe('wrapTime', () => {
  it('keeps shader time small in a long session', () => {
    expect(wrapTime(3601.5, 3600)).toBeCloseTo(1.5);
  });

  it('leaves early times alone', () => {
    expect(wrapTime(12, 3600)).toBe(12);
  });
});
