import { describe, it, expect } from 'vitest';
import { formatCardDate, sanitizeName, loadName, saveName } from './cardText.js';

describe('cardText', () => {
  it('formatCardDate uses the long local date', () => {
    expect(formatCardDate(new Date(2026, 10, 30), 'en-GB')).toBe('30 November 2026');
  });
  it('sanitizeName trims and caps at 30 chars', () => {
    expect(sanitizeName('  Sam  ')).toBe('Sam');
    expect(sanitizeName('x'.repeat(40))).toHaveLength(30);
  });
  it('loadName/saveName survive a throwing storage', () => {
    const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    expect(loadName(bad)).toBe('');
    expect(() => saveName('Sam', bad)).not.toThrow();
  });
  it('round-trips a name through storage', () => {
    const data = {};
    const ok = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
    saveName('  Sam ', ok);
    expect(loadName(ok)).toBe('Sam');
  });
});
