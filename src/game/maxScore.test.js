import { describe, expect, it } from 'vitest';
import { RushGame } from './RushGame.js';
import { isPlausibleScore, maxPossibleScore, scoreBounds } from './maxScore.js';

const DT = 0.05;

/** Plays one round hitting every target instantly; returns the stats from onEnd. */
function playPerfectRound(seed) {
  let stats = null;
  const game = new RushGame({ hooks: { onEnd: (s) => { stats = s; } } });
  game.start(seed);
  while (game.phase !== 'results') {
    const target = game.target;
    if (game.phase === 'playing' && target) {
      game.offerAction(target.kind === 'item'
        ? { type: 'spawn', item: target.item, at: { x: 0.5, y: 0.5 } }
        : { type: target.kind });
    }
    game.update(DT);
  }
  return stats;
}

describe('scoreBounds', () => {
  it('derives the limits from the real rules', () => {
    expect(scoreBounds()).toEqual({ maxPerHit: 800, maxBonuses: 7, bonusExtra: 1600 });
  });
});

describe('maxPossibleScore', () => {
  it('counts every hit at the top multiplier plus the bonus extras', () => {
    expect(maxPossibleScore(0)).toBe(0);
    expect(maxPossibleScore(1)).toBe(2400);
    expect(maxPossibleScore(10)).toBe(19200);
  });
});

describe('isPlausibleScore', () => {
  it('accepts a score within the maximum', () => {
    expect(isPlausibleScore({ score: 840, hits: 7 })).toBe(true);
  });

  it('rejects a score one over the maximum', () => {
    const max = maxPossibleScore(7);
    expect(isPlausibleScore({ score: max, hits: 7 })).toBe(true);
    expect(isPlausibleScore({ score: max + 1, hits: 7 })).toBe(false);
  });

  it('rejects negative and non-integer values', () => {
    expect(isPlausibleScore({ score: -1, hits: 7 })).toBe(false);
    expect(isPlausibleScore({ score: 100, hits: -1 })).toBe(false);
    expect(isPlausibleScore({ score: 10.5, hits: 7 })).toBe(false);
    expect(isPlausibleScore({ score: 100, hits: 1.5 })).toBe(false);
  });

  it('rejects more hits than a hand can make', () => {
    expect(isPlausibleScore({ score: 0, hits: 121 })).toBe(false);
  });
});

describe('real game', () => {
  it('never scores above the maximum, even hitting every target instantly', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { score, hits } = playPerfectRound(seed);
      expect(hits).toBeGreaterThan(0); // the round really was played
      expect(score).toBeLessThanOrEqual(maxPossibleScore(hits));
    }
  });
});
