import { describe, expect, it } from 'vitest';
import { worldScale } from './itemScale.js';

describe('worldScale', () => {
  it('is the spot factor × global scale × the item\'s mean size', () => {
    expect(worldScale({ size: [0.8, 1.2] }, 2, 0.5)).toBeCloseTo(0.5 * 2 * 1.0);
  });
});
