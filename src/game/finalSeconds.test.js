import { describe, expect, it } from 'vitest';
import { finalSecondCrossed } from './finalSeconds.js';

describe('finalSecondCrossed', () => {
  it('is silent before the final seconds', () => {
    expect(finalSecondCrossed(11.02, 10.99, 10)).toBe(null);
    expect(finalSecondCrossed(30.01, 29.99, 10)).toBe(null);
  });

  it('ticks when the shown second changes inside the window', () => {
    expect(finalSecondCrossed(10.01, 9.99, 10)).toBe(10);
    expect(finalSecondCrossed(3.01, 2.98, 10)).toBe(3);
    expect(finalSecondCrossed(1.01, 0.99, 10)).toBe(1);
  });

  it('does not tick within one second or at the end', () => {
    expect(finalSecondCrossed(5.5, 5.2, 10)).toBe(null);
    expect(finalSecondCrossed(0.5, 0, 10)).toBe(null);
  });

  it('a long step reports the latest second only', () => {
    expect(finalSecondCrossed(9.9, 7.1, 10)).toBe(8);
  });
});
