import { describe, expect, it } from 'vitest';
import { dailyDay, dailyDayOfSeed, dailySeed } from './dailyChallenge.js';

describe('dailyChallenge', () => {
  it('names the UTC day', () => {
    expect(dailyDay(new Date('2026-12-10T23:30:00Z'))).toBe('2026-12-10');
    expect(dailyDay(new Date('2026-01-05T00:00:00Z'))).toBe('2026-01-05');
  });

  it('gives one stable seed per day, different from the next day', () => {
    expect(dailySeed('2026-12-10')).toBe(dailySeed('2026-12-10'));
    expect(dailySeed('2026-12-10')).not.toBe(dailySeed('2026-12-11'));
    expect(Number.isInteger(dailySeed('2026-12-10'))).toBe(true);
    expect(dailySeed('2026-12-10')).toBeGreaterThanOrEqual(0);
  });

  it('refuses something that is not a day', () => {
    expect(() => dailySeed('yesterday')).toThrow();
  });

  it("finds today's or yesterday's daily from a round's seed, and nothing else", () => {
    const now = new Date('2026-12-11T00:00:30Z');
    expect(dailyDayOfSeed(dailySeed('2026-12-11'), now)).toBe('2026-12-11');
    expect(dailyDayOfSeed(dailySeed('2026-12-10'), now)).toBe('2026-12-10');
    expect(dailyDayOfSeed(dailySeed('2026-12-09'), now)).toBe(null);
    expect(dailyDayOfSeed(12345, now)).toBe(null);
  });
});
