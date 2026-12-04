import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { MESSAGES } from './messages.js';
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

describe('createGameHooks: practice', () => {
  const TREE = { kind: 'item', item: 'tree', isBonus: false };
  const setup = () => {
    const deps = {
      hud: { showTarget: vi.fn(), setPractice: vi.fn() }, toast: { show: vi.fn() }, countdown: {},
      sfx: { play: vi.fn() }, results: {}, catalog: { tree: { emoji: '🎄', color: 1 } },
      markPracticed: vi.fn(), track: vi.fn(),
    };
    return { deps, hooks: createGameHooks(deps) };
  };

  it('shows the practice target with its step', () => {
    const { deps, hooks } = setup();
    hooks.onPractice({ target: TREE, step: 1, total: 3 });
    expect(deps.hud.showTarget).toHaveBeenCalledWith({
      label: MESSAGES.practiceLabel(1, 3), emoji: '🎄', gesture: '✋', isBonus: false,
    });
  });

  it('remembers the practice and counts it, done or skipped', () => {
    const { deps, hooks } = setup();
    hooks.onPracticeEnd({ skipped: true });
    expect(deps.markPracticed).toHaveBeenCalledTimes(1);
    expect(deps.track).toHaveBeenCalledWith(EVENTS.PRACTICE_DONE, { skipped: true });
  });
});
