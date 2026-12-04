import { describe, it, expect } from 'vitest';
import { nextShootingDelayS, shootingStarAt } from './shootingStarPath.js';

describe('nextShootingDelayS', () => {
  it('stays inside [min, max)', () => {
    expect(nextShootingDelayS(() => 0, 8, 15)).toBe(8);
    expect(nextShootingDelayS(() => 0.999, 8, 15)).toBeLessThan(15);
    expect(nextShootingDelayS(() => 0.5, 8, 15)).toBeCloseTo(11.5);
  });
});

describe('shootingStarAt', () => {
  const a = { x: 0, y: 10, z: -26 };
  const b = { x: 10, y: 4, z: -26 };

  it('starts invisible at the start point', () => {
    const out = { x: 0, y: 0, z: 0, alpha: 0 };
    expect(shootingStarAt(0, a, b, out)).toMatchObject({ x: 0, y: 10, alpha: 0 });
  });

  it('is brightest halfway along the line', () => {
    const out = { x: 0, y: 0, z: 0, alpha: 0 };
    expect(shootingStarAt(0.5, a, b, out).x).toBeCloseTo(5);
    expect(shootingStarAt(0.5, a, b, out).y).toBeCloseTo(7);
    expect(shootingStarAt(0.5, a, b, out).z).toBeCloseTo(-26);
    expect(shootingStarAt(0.5, a, b, out).alpha).toBeCloseTo(1);
  });

  it('clamps progress past the end to the end point, faded out', () => {
    const out = { x: 0, y: 0, z: 0, alpha: 0 };
    expect(shootingStarAt(1.4, a, b, out).alpha).toBeCloseTo(0);
    expect(out.x).toBeCloseTo(10);
    expect(out.y).toBeCloseTo(4);
    expect(shootingStarAt(-0.5, a, b, out)).toMatchObject({ x: 0, y: 10, alpha: 0 });
  });

  it('writes into and returns the given object (no allocation)', () => {
    const out = { x: 0, y: 0, z: 0, alpha: 0 };
    expect(shootingStarAt(0.5, a, b, out)).toBe(out);
  });
});
