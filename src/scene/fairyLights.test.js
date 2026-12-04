import { describe, it, expect } from 'vitest';
import { fairyLightPositions, nearestPines } from './fairyLights.js';

const PINE = { x: 2, y: 1, z: -13, s: 2 }; // cone centre; radius 0.9·s, height 3·s

describe('fairyLightPositions', () => {
  it('gives xyz for every light, shared over the pines', () => {
    const p = fairyLightPositions([PINE, { ...PINE, x: -4 }], 24);
    expect(p).toBeInstanceOf(Float32Array);
    expect(p.length).toBe(24 * 3);
  });

  it('wraps the lights around the cone, from its base to near its tip', () => {
    const p = fairyLightPositions([PINE], 20);
    const halfH = 1.5 * PINE.s;
    for (let i = 0; i < p.length; i += 3) {
      expect(Math.abs(p[i] - PINE.x)).toBeLessThanOrEqual(0.9 * PINE.s + 0.2);
      expect(p[i + 1]).toBeGreaterThanOrEqual(PINE.y - halfH);
      expect(p[i + 1]).toBeLessThanOrEqual(PINE.y + halfH);
    }
  });
});

describe('nearestPines', () => {
  it('picks the pines closest to x, nearest first', () => {
    const pines = [{ x: -10 }, { x: 3 }, { x: 1 }, { x: 20 }];
    expect(nearestPines(pines, 0, 2).map((p) => p.x)).toEqual([1, 3]);
  });
});
