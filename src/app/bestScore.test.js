import { describe, it, expect } from 'vitest';
import { loadBest, recordScore } from './bestScore.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data,
  };
}

const throwing = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
};

describe('bestScore', () => {
  it('has no best at first', () => {
    expect(loadBest(memoryStorage())).toBe(0);
  });

  it('ignores junk in storage', () => {
    expect(loadBest(memoryStorage({ 'magicHands.rushBest': 'abc' }))).toBe(0);
    expect(loadBest(memoryStorage({ 'magicHands.rushBest': '-5' }))).toBe(0);
  });

  it('saves a new best and reports it', () => {
    const storage = memoryStorage();
    expect(recordScore(1200, storage)).toEqual({ best: 1200, isNewBest: true });
    expect(loadBest(storage)).toBe(1200);
  });

  it('keeps the old best when the round was lower or equal', () => {
    const storage = memoryStorage({ 'magicHands.rushBest': '1500' });
    expect(recordScore(900, storage)).toEqual({ best: 1500, isNewBest: false });
    expect(recordScore(1500, storage)).toEqual({ best: 1500, isNewBest: false });
    expect(loadBest(storage)).toBe(1500);
  });

  it('does not call a zero score a new best', () => {
    expect(recordScore(0, memoryStorage()).isNewBest).toBe(false);
  });

  it('survives storage that throws (private window)', () => {
    expect(loadBest(throwing)).toBe(0);
    expect(recordScore(700, throwing)).toEqual({ best: 700, isNewBest: true });
  });
});
