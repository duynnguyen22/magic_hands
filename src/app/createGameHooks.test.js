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

describe('createGameHooks: leaderboard', () => {
  it('hands the finished round to onRoundEnd after the results show', () => {
    const order = [];
    const onRoundEnd = vi.fn(() => order.push('roundEnd'));
    const hooks = createGameHooks({
      hud: {}, toast: {}, countdown: {}, sfx: { play: vi.fn() },
      results: { show: vi.fn(() => order.push('show')) },
      record: () => ({ best: 1, isNewBest: false }), onRoundEnd,
    });
    const stats = { score: 840, hits: 7, bestStreak: 4, seed: 1 };
    hooks.onEnd(stats);
    expect(onRoundEnd).toHaveBeenCalledWith(stats);
    expect(order).toEqual(['show', 'roundEnd']);
  });

  it('logs a rejected onRoundEnd instead of leaving an unhandled rejection', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('ui broke');
    const hooks = createGameHooks({
      hud: {}, toast: {}, countdown: {}, sfx: { play: vi.fn() }, results: { show: vi.fn() },
      record: () => ({ best: 1, isNewBest: false }), onRoundEnd: () => Promise.reject(failure),
    });
    hooks.onEnd({ score: 840, hits: 7, bestStreak: 4, seed: 1 });
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith(expect.any(String), failure));
    error.mockRestore();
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

describe('createGameHooks: game feel', () => {
  const ITEM = { kind: 'item', item: 'tree', isBonus: false };
  const CATALOG = { tree: { emoji: '🎄', color: 0 }, star: { emoji: '⭐', color: 0 } };
  function setup(extra = {}) {
    const hud = { popPoints: vi.fn(), showTarget: vi.fn(), showNext: vi.fn(), tierUp: vi.fn(), tickClock: vi.fn(), shake: vi.fn() };
    const deps = { hud, toast: { show: vi.fn() }, countdown: {}, sfx: { play: vi.fn() }, results: {}, catalog: CATALOG, ...extra };
    return { deps, hooks: createGameHooks(deps) };
  }

  it('previews the next target beside the current one', () => {
    const { deps, hooks } = setup();
    hooks.onTarget({ target: ITEM, upcoming: { kind: 'item', item: 'star', isBonus: false } });
    expect(deps.hud.showNext).toHaveBeenCalledWith(expect.objectContaining({ emoji: '⭐', isBonus: false }));
    hooks.onTarget({ target: ITEM, upcoming: null });
    expect(deps.hud.showNext).toHaveBeenLastCalledWith(null);
  });

  it('pitches an item hit by the streak and celebrates a new multiplier', () => {
    const { deps, hooks } = setup();
    hooks.onHit({ target: ITEM, points: 300, streak: 3, multiplier: 2, isTierUp: true });
    expect(deps.sfx.play).toHaveBeenCalledWith('streakHit', { streak: 3 });
    expect(deps.sfx.play).toHaveBeenCalledWith('tierUp', { multiplier: 2 });
    expect(deps.hud.tierUp).toHaveBeenCalledWith(MESSAGES.gameTierUp(2));
  });

  it('ticks the final seconds on the clock and in sound', () => {
    const { deps, hooks } = setup();
    hooks.onFinalSecond(3);
    expect(deps.hud.tickClock).toHaveBeenCalledWith(3);
    expect(deps.sfx.play).toHaveBeenCalledWith('tick', { second: 3 });
  });

  it('a long streak breaking cuts the flow and shakes the view; a short one does not', () => {
    const onStreakBreak = vi.fn();
    const shakeTarget = { classList: { add: vi.fn(), remove: vi.fn() }, offsetWidth: 0 };
    const { hooks } = setup({ onStreakBreak, shakeTarget });
    hooks.onWrong({ lostStreak: 2 });
    expect(onStreakBreak).not.toHaveBeenCalled();
    hooks.onTimeout({ target: ITEM, lostStreak: 5 });
    expect(onStreakBreak).toHaveBeenCalledWith(5);
    expect(shakeTarget.classList.add).toHaveBeenCalledWith('streak-shake');
  });
});
