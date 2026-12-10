import { describe, expect, it, vi } from 'vitest';
import { EVENTS, MEDIAPIPE } from '../config.js';
import { MESSAGES } from './messages.js';
import { createRaceHooks } from './createRaceHooks.js';

const TREE = { kind: 'item', item: 'tree', isBonus: false };

function setup({ tracker } = {}) {
  const fakeTracker = { setNumHands: vi.fn(() => Promise.resolve()) };
  const deps = {
    stage: { toWorld: vi.fn(() => ({ x: 1 })), setCoverSource: vi.fn() },
    items: { meltAll: vi.fn(), spawn: vi.fn(() => ({ position: { x: 1 } })) },
    catalog: { tree: { emoji: '🎄', color: 7 } },
    bursts: { spawn: vi.fn() }, toast: { show: vi.fn() }, sfx: { play: vi.fn() },
    countdown: { show: vi.fn(), hide: vi.fn() },
    hud: {
      setActive: vi.fn(), showBoard: vi.fn(), showTarget: vi.fn(), hideTarget: vi.fn(),
      popPoints: vi.fn(), shake: vi.fn(), showNext: vi.fn(), tickClock: vi.fn(),
    },
    results: { show: vi.fn(), hide: vi.fn() },
    backdrop: { visible: true }, bgVideo: { hidden: true, srcObject: null, paused: false },
    getTracker: () => (tracker === undefined ? fakeTracker : tracker),
    track: vi.fn(),
  };
  return { deps, fakeTracker, hooks: createRaceHooks(deps) };
}

describe('createRaceHooks', () => {
  it('a race shows the full-screen camera and asks the tracker for four hands; leaving restores both', () => {
    const { deps, fakeTracker, hooks } = setup();
    hooks.onPhase('countdown');
    expect(deps.backdrop.visible).toBe(false);
    expect(deps.bgVideo.hidden).toBe(false);
    expect(deps.stage.setCoverSource).toHaveBeenLastCalledWith(deps.bgVideo);
    expect(fakeTracker.setNumHands).toHaveBeenLastCalledWith(MEDIAPIPE.RACE_NUM_HANDS);
    hooks.onPhase('playing');
    expect(fakeTracker.setNumHands).toHaveBeenCalledTimes(1);
    hooks.onPhase('off');
    expect(deps.backdrop.visible).toBe(true);
    expect(deps.bgVideo.hidden).toBe(true);
    expect(deps.stage.setCoverSource).toHaveBeenLastCalledWith(null);
    expect(fakeTracker.setNumHands).toHaveBeenLastCalledWith(MEDIAPIPE.NUM_HANDS);
    expect(fakeTracker.setNumHands).toHaveBeenCalledTimes(2);
  });

  it('Play again (results, then countdown) does not ask for the hand count again', () => {
    const { fakeTracker, hooks } = setup();
    hooks.onPhase('countdown');
    hooks.onPhase('playing');
    hooks.onPhase('results');
    hooks.onPhase('countdown');
    expect(fakeTracker.setNumHands).toHaveBeenCalledTimes(1);
  });

  it('survives a missing tracker (keyboard play)', () => {
    const { hooks } = setup({ tracker: null });
    expect(() => { hooks.onPhase('countdown'); hooks.onPhase('off'); }).not.toThrow();
  });

  it('a hit pops the points on that player\'s half and the item at the hand', () => {
    const { deps, hooks } = setup();
    hooks.onHit({ player: 1, target: TREE, points: 100, at: { x: 0.2, y: 0.3 } });
    expect(deps.hud.popPoints).toHaveBeenCalledWith(1, '+100');
    expect(deps.items.spawn).toHaveBeenCalledTimes(1);
    expect(deps.sfx.play).toHaveBeenCalledWith('streakHit', { streak: 1 });
  });

  it('a wrong gesture shakes only that half', () => {
    const { deps, hooks } = setup();
    hooks.onWrong({ player: 0 });
    expect(deps.hud.shake).toHaveBeenCalledTimes(1);
    expect(deps.hud.shake).toHaveBeenCalledWith(0);
    expect(deps.sfx.play).toHaveBeenCalledWith('boop');
  });

  it('results name the winner, or a tie, and count the round', () => {
    const { deps, hooks } = setup();
    hooks.onEnd({ scores: [100, 300], winner: 1 });
    expect(deps.results.show).toHaveBeenLastCalledWith({ scores: [100, 300], line: 'Right wins 🏆' });
    hooks.onEnd({ scores: [200, 200], winner: null });
    expect(deps.results.show).toHaveBeenLastCalledWith({ scores: [200, 200], line: MESSAGES.raceTie });
    expect(deps.track).toHaveBeenCalledWith(EVENTS.RACE_FINISHED, { scores: [100, 300] });
  });

  it('sudden death keeps the board up and announces the tiebreak', () => {
    const { deps, hooks } = setup();
    hooks.onPhase('countdown');
    hooks.onPhase('suddenDeath');
    expect(deps.hud.showBoard).toHaveBeenLastCalledWith(true);
    expect(deps.hud.hideTarget).toHaveBeenCalledTimes(1); // only for the countdown
    expect(deps.toast.show).toHaveBeenLastCalledWith(MESSAGES.raceSuddenDeath);
  });

  it('announces double points and pops a streak bonus on the scorer\'s half', () => {
    const { deps, hooks } = setup();
    hooks.onDoublePoints();
    expect(deps.toast.show).toHaveBeenCalledWith(MESSAGES.raceDoublePoints);
    hooks.onHit({ player: 1, target: TREE, points: 2, streakBonus: 1, streak: 3, scores: [0, 2] });
    expect(deps.hud.popPoints).toHaveBeenCalledWith(1, MESSAGES.raceStreakPop(1));
  });

  it('previews the next target and ticks the final seconds', () => {
    const { deps, hooks } = setup();
    hooks.onTarget({ target: TREE, upcoming: TREE });
    expect(deps.hud.showNext).toHaveBeenCalledWith({ emoji: '🎄', gesture: expect.any(String), isBonus: false });
    hooks.onFinalSecond(2);
    expect(deps.hud.tickClock).toHaveBeenCalledWith(2);
  });
});
