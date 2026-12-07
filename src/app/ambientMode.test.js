import { describe, it, expect } from 'vitest';
import { createAmbientFlow, isAmbientActive, wrapTime } from './ambientMode.js';

describe('isAmbientActive', () => {
  it('runs the moving sky in free play', () => {
    expect(isAmbientActive({ cardPhase: 'off', isGameActive: false })).toBe(true);
  });

  it('stops it during Gesture Rush', () => {
    expect(isAmbientActive({ cardPhase: 'off', isGameActive: true })).toBe(false);
  });

  it('stops it during Gesture Race', () => {
    expect(isAmbientActive({ cardPhase: 'off', isGameActive: false, isRaceActive: true })).toBe(false);
  });

  it('stops it in every card phase, so Hide me photos have no half-drawn aurora', () => {
    for (const cardPhase of ['building', 'celebrating', 'countdown', 'capturing', 'preview']) {
      expect(isAmbientActive({ cardPhase, isGameActive: false })).toBe(false);
    }
  });
});

describe('createAmbientFlow', () => {
  function fakeAmbient() {
    const calls = [];
    return { calls, setActive: (a) => calls.push(['setActive', a]), update: (dt, t) => calls.push(['update', dt, t]) };
  }

  it('runs the sky in free play with a wrapped clock', () => {
    const ambient = fakeAmbient();
    const flow = createAmbientFlow({ ambient, card: { phase: 'off' }, game: { isActive: false }, race: { isActive: false }, wrapS: 100 });
    flow.update(0.016, 250);
    expect(ambient.calls).toEqual([['setActive', true], ['update', 0.016, 50]]);
  });

  it('switches it off the moment a round starts', () => {
    const ambient = fakeAmbient();
    const game = { isActive: false };
    const flow = createAmbientFlow({ ambient, card: { phase: 'off' }, game, race: { isActive: false }, wrapS: 100 });
    game.isActive = true;
    flow.update(0.016, 1);
    expect(ambient.calls[0]).toEqual(['setActive', false]);
  });

  it('switches it off while a race is on', () => {
    const ambient = fakeAmbient();
    const flow = createAmbientFlow({ ambient, card: { phase: 'off' }, game: { isActive: false }, race: { isActive: true }, wrapS: 100 });
    flow.update(0.016, 1);
    expect(ambient.calls[0]).toEqual(['setActive', false]);
  });
});

describe('wrapTime', () => {
  it('keeps shader time small in a long session', () => {
    expect(wrapTime(3601.5, 3600)).toBeCloseTo(1.5);
  });

  it('leaves early times alone', () => {
    expect(wrapTime(12, 3600)).toBe(12);
  });
});
