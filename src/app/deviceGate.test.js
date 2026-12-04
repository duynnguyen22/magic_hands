import { describe, expect, it } from 'vitest';
import { shouldGatePhone } from './deviceGate.js';

describe('shouldGatePhone', () => {
  it('lets a laptop or desktop play (mouse or trackpad present)', () => {
    expect(shouldGatePhone({ hasFinePointer: true, isOverridden: false })).toBe(false);
  });

  it('gates a phone or tablet (touch only)', () => {
    expect(shouldGatePhone({ hasFinePointer: false, isOverridden: false })).toBe(true);
  });

  it('lets a phone play anyway when the player insists', () => {
    expect(shouldGatePhone({ hasFinePointer: false, isOverridden: true })).toBe(false);
  });
});
