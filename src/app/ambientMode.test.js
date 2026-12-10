import { describe, it, expect } from 'vitest';
import { createAmbientFlow, flowLevel, isAmbientActive, wrapTime } from './ambientMode.js';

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
    return {
      calls, setActive: (a) => calls.push(['setActive', a]), update: (dt, t) => calls.push(['update', dt, t]),
      setFlow: (level) => calls.push(['setFlow', level]), breakFlow: () => calls.push(['breakFlow']),
    };
  }
  const snow = { setFlow: () => {} };
  const make = (deps) => createAmbientFlow({ snow, card: { phase: 'off' }, race: { isActive: false }, wrapS: 100, ...deps });

  it('runs the sky in free play with a wrapped clock', () => {
    const ambient = fakeAmbient();
    const flow = make({ ambient, game: { isActive: false } });
    flow.update(0.016, 250);
    expect(ambient.calls).toEqual([['setActive', true], ['setFlow', 0], ['update', 0.016, 50]]);
  });

  it('feeds a Rush streak multiplier in as the flow level, to the sky and the snow', () => {
    const ambient = fakeAmbient();
    const snowLevels = [];
    const game = { isActive: true, isPlaying: true, multiplier: 4 };
    const flow = createAmbientFlow({ ambient, snow: { setFlow: (l) => snowLevels.push(l) }, card: { phase: 'off' }, game, race: { isActive: false } });
    flow.update(0.016, 1);
    expect(ambient.calls).toContainEqual(['setFlow', 1]);
    expect(snowLevels).toEqual([1]);
  });

  it('cuts the aurora on a broken streak and whenever a card is open', () => {
    const ambient = fakeAmbient();
    const flow = make({ ambient, game: { isActive: false }, card: { phase: 'building' } });
    flow.breakFlow();
    flow.update(0.016, 1);
    expect(ambient.calls.filter(([name]) => name === 'breakFlow')).toHaveLength(2);
  });

  it('switches it off the moment a round starts', () => {
    const ambient = fakeAmbient();
    const game = { isActive: false };
    const flow = make({ ambient, game });
    game.isActive = true;
    flow.update(0.016, 1);
    expect(ambient.calls[0]).toEqual(['setActive', false]);
  });

  it('switches it off while a race is on', () => {
    const ambient = fakeAmbient();
    const flow = make({ ambient, game: { isActive: false }, race: { isActive: true } });
    flow.update(0.016, 1);
    expect(ambient.calls[0]).toEqual(['setActive', false]);
  });
});

describe('flowLevel', () => {
  it('is calm at x1 and full at the top multiplier', () => {
    expect(flowLevel(1, 4)).toBe(0);
    expect(flowLevel(2, 4)).toBeCloseTo(1 / 3);
    expect(flowLevel(4, 4)).toBe(1);
    expect(flowLevel(9, 4)).toBe(1);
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
