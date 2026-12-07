import { describe, it, expect } from 'vitest';
import { formatClock } from './hudHelpers.js';

describe('formatClock', () => {
  it('writes whole seconds as m:ss', () => {
    expect(formatClock(42)).toBe('0:42');
  });

  it('rounds up, so 0:00 only shows when the round is over', () => {
    expect(formatClock(59.2)).toBe('1:00');
    expect(formatClock(0)).toBe('0:00');
  });
});
