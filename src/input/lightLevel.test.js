import { describe, expect, it } from 'vitest';
import { isDark, meanLuma } from './lightLevel.js';

/** RGBA pixels, all the same colour. */
const pixels = (n, [r, g, b]) => new Uint8ClampedArray(Array.from({ length: n }, () => [r, g, b, 255]).flat());
const LIGHT = { DARK_BELOW: 50, LIGHT_ABOVE: 65 };

describe('meanLuma', () => {
  it('is 0 for black and 255 for white', () => {
    expect(meanLuma(pixels(4, [0, 0, 0]))).toBe(0);
    expect(meanLuma(pixels(4, [255, 255, 255]))).toBeCloseTo(255, 5);
  });

  it('weighs green over red over blue, like the eye', () => {
    const green = meanLuma(pixels(1, [0, 200, 0]));
    const red = meanLuma(pixels(1, [200, 0, 0]));
    const blue = meanLuma(pixels(1, [0, 0, 200]));
    expect(green).toBeGreaterThan(red);
    expect(red).toBeGreaterThan(blue);
  });

  it('averages over all pixels and ignores alpha', () => {
    const half = new Uint8ClampedArray([0, 0, 0, 0, 255, 255, 255, 0]);
    expect(meanLuma(half)).toBeCloseTo(127.5, 5);
  });
});

describe('isDark', () => {
  it('turns dark below DARK_BELOW and light again only above LIGHT_ABOVE', () => {
    expect(isDark(40, false, LIGHT)).toBe(true);
    expect(isDark(55, false, LIGHT)).toBe(false);
    expect(isDark(55, true, LIGHT)).toBe(true); // in between: keep what it was
    expect(isDark(70, true, LIGHT)).toBe(false);
  });
});
