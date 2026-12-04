import { describe, it, expect } from 'vitest';
import { hillProfile, heightAt } from './hillProfile.js';
import { seededRng } from '../utils/seededRng.js';

const OPTS = { width: 90, height: 4, bumps: 3, segments: 60 };

describe('hillProfile', () => {
  it('spans the width exactly with segments + 1 points inside [0, height]', () => {
    const p = hillProfile({ ...OPTS, rng: seededRng(7) });
    expect(p.length).toBe(61 * 2);
    expect(p[0]).toBe(-45);
    expect(p[p.length - 2]).toBe(45);
    for (let i = 1; i < p.length; i += 2) {
      expect(p[i]).toBeGreaterThanOrEqual(0);
      expect(p[i]).toBeLessThanOrEqual(4);
    }
  });

  it('spaces x evenly', () => {
    const p = hillProfile({ ...OPTS, rng: seededRng(7) });
    const step = 90 / 60;
    for (let i = 2; i < p.length; i += 2) expect(p[i] - p[i - 2]).toBeCloseTo(step, 4);
  });

  it('uses the whole height range (min 0, max height)', () => {
    const p = hillProfile({ ...OPTS, rng: seededRng(3) });
    const ys = Array.from(p).filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeCloseTo(0, 5);
    expect(Math.max(...ys)).toBeCloseTo(4, 5);
  });

  it('is repeatable for a seed and differs between seeds', () => {
    const p = hillProfile({ ...OPTS, rng: seededRng(7) });
    expect(hillProfile({ ...OPTS, rng: seededRng(7) })).toEqual(p);
    expect(hillProfile({ ...OPTS, rng: seededRng(8) })).not.toEqual(p);
  });

  it('stays flat at 0 when there are no bumps', () => {
    const p = hillProfile({ ...OPTS, bumps: 0, rng: seededRng(1) });
    for (let i = 1; i < p.length; i += 2) expect(p[i]).toBe(0);
  });
});

describe('heightAt', () => {
  const line = new Float32Array([0, 0, 10, 2]);

  it('interpolates between neighbouring points', () => {
    expect(heightAt(line, 5)).toBeCloseTo(1);
    expect(heightAt(line, 0)).toBe(0);
    expect(heightAt(line, 10)).toBe(2);
  });

  it('clamps to the end heights outside the range', () => {
    expect(heightAt(line, 99)).toBe(2);
    expect(heightAt(line, -5)).toBe(0);
  });

  it('matches the profile at its own points', () => {
    const p = hillProfile({ ...OPTS, rng: seededRng(7) });
    expect(heightAt(p, p[20])).toBeCloseTo(p[21], 5);
  });
});
