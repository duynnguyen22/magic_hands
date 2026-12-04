import { describe, expect, it } from 'vitest';
import { twinklePhases } from './twinklePoints.js';

describe('twinklePhases', () => {
  it('gives one phase per point', () => {
    expect(twinklePhases(37, 1)).toHaveLength(37);
    expect(twinklePhases(0, 1)).toHaveLength(0);
  });

  it('keeps every phase in [0, 2π)', () => {
    for (const phase of twinklePhases(2000, 7)) {
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(Math.PI * 2);
    }
  });

  it('gives the same phases for the same seed', () => {
    expect(twinklePhases(50, 42)).toEqual(twinklePhases(50, 42));
  });

  it('gives different phases for different seeds', () => {
    expect(twinklePhases(50, 42)).not.toEqual(twinklePhases(50, 43));
  });
});
