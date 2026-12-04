import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { createGameHooks } from './createGameHooks.js';

describe('createGameHooks: funnel events', () => {
  it('counts a finished round with its score and hits', () => {
    const track = vi.fn();
    const hooks = createGameHooks({
      hud: {}, toast: {}, countdown: {}, sfx: { play: vi.fn() }, results: { show: vi.fn() },
      record: () => ({ best: 900, isNewBest: false }), track,
    });
    hooks.onEnd({ score: 840, hits: 7, bestStreak: 4, seed: 1 });
    expect(track).toHaveBeenCalledWith(EVENTS.RUSH_FINISHED, { score: 840, hits: 7 });
  });
});
