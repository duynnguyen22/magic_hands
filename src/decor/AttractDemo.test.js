import { describe, expect, it, vi } from 'vitest';
import { DEMO } from '../config.js';
import { AttractDemo } from './AttractDemo.js';
import { DecorScene } from './DecorScene.js';
import { DECOR_SPOTS } from './decorLayout.js';

const DT = 0.05; // the frame loop's cap, so steps look like real frames

/** Runs the demo for `durationS` in DT steps; returns every Action with the step time it came out at. */
function run(demo, durationS, dt = DT) {
  const out = [];
  let t = 0;
  for (let i = 0; i < Math.round(durationS / dt); i += 1) {
    t += dt;
    for (const action of demo.update(dt)) out.push({ atS: t, action });
  }
  return out;
}

const spawnsOf = (events) => events.filter((e) => e.action.type === 'spawn');

describe('AttractDemo: one loop', () => {
  it('stays quiet before START_S, then spawns the first spot', () => {
    const demo = new AttractDemo();
    expect(run(demo, DEMO.START_S - DT)).toEqual([]);
    const [first] = run(demo, DT * 2);
    expect(first.action).toMatchObject({ type: 'spawn', item: DECOR_SPOTS[0].item });
  });

  it('spawns every spot in layout order (stacked spots after their base), then melts once', () => {
    const demo = new AttractDemo();
    const events = run(demo, demo.cycleS);
    expect(spawnsOf(events).map((e) => e.action.item)).toEqual(DECOR_SPOTS.map((s) => s.item));
    expect(events.map((e) => e.action.type)).toEqual([...DECOR_SPOTS.map(() => 'spawn'), 'melt']);
  });

  it('flies each piece up from under its own spot (x mirrored into camera space)', () => {
    const events = spawnsOf(run(new AttractDemo(), new AttractDemo().cycleS));
    events.forEach(({ action }, i) => {
      expect(action.at).toEqual({ x: 1 - DECOR_SPOTS[i].x, y: DEMO.FROM_Y });
      expect(action).not.toHaveProperty('player');
    });
  });

  it('spaces same-kind pieces REPEAT_GAP_S apart, others STEP_S, and melts HOLD_S after the last', () => {
    const demo = new AttractDemo();
    const events = run(demo, demo.cycleS, 0.001);
    for (let i = 1; i < DECOR_SPOTS.length; i += 1) {
      const gap = DECOR_SPOTS[i].item === DECOR_SPOTS[i - 1].item ? DEMO.REPEAT_GAP_S : DEMO.STEP_S;
      expect(events[i].atS - events[i - 1].atS).toBeCloseTo(gap, 2);
    }
    const last = events.length - 1;
    expect(events[last].atS - events[last - 1].atS).toBeCloseTo(DEMO.HOLD_S, 2);
  });

  it('lasts START_S + the gaps + HOLD_S + REST_S (19.3 s with the current yard)', () => {
    expect(new AttractDemo().cycleS).toBeCloseTo(19.3, 6);
  });
});

describe('AttractDemo: looping and timing', () => {
  it('starts over after the melt: the second loop repeats the first, cycleS later', () => {
    const demo = new AttractDemo();
    const events = run(demo, demo.cycleS * 2);
    const half = events.length / 2;
    expect(half).toBe(DECOR_SPOTS.length + 1);
    for (let i = 0; i < half; i += 1) {
      expect(events[half + i].action).toBe(events[i].action);
      expect(events[half + i].atS - events[i].atS).toBeCloseTo(demo.cycleS, 1);
    }
  });

  it('returns every Action in order from one huge update spanning more than a loop', () => {
    const stepped = new AttractDemo();
    const expected = run(stepped, stepped.cycleS * 2.5).map((e) => e.action);
    const demo = new AttractDemo();
    expect(demo.update(demo.cycleS * 2.5)).toEqual(expected);
    expect(demo.update(DT)).toEqual([]);
  });

  it('starts over from the first spawn after reset() mid-loop', () => {
    const demo = new AttractDemo();
    run(demo, 8);
    demo.reset();
    expect(run(demo, DEMO.START_S - DT)).toEqual([]);
    const [first] = run(demo, DT * 2);
    expect(first.action).toMatchObject({ type: 'spawn', item: DECOR_SPOTS[0].item });
  });

  it('throws on an empty layout', () => {
    expect(() => new AttractDemo({ spots: [] })).toThrow();
  });
});

describe('AttractDemo with the real DecorScene', () => {
  it('builds the whole yard every loop: no rejects, complete before the melt', () => {
    const hooks = { onPlace: vi.fn(), onReject: vi.fn(), onComplete: vi.fn(), onReset: vi.fn() };
    const decor = new DecorScene({ hooks });
    const demo = new AttractDemo();
    const phasesAtMelt = [];
    const steps = Math.round((demo.cycleS * 2) / DT);
    for (let i = 0; i < steps; i += 1) {
      for (const action of demo.update(DT)) {
        if (action.type === 'spawn') decor.offerItem(action.item, action.at);
        if (action.type === 'melt') {
          phasesAtMelt.push(decor.phase);
          decor.reset();
        }
      }
      decor.update(DT);
    }
    expect(hooks.onReject).not.toHaveBeenCalled();
    expect(hooks.onPlace).toHaveBeenCalledTimes(DECOR_SPOTS.length * 2);
    expect(hooks.onComplete).toHaveBeenCalledTimes(2);
    expect(phasesAtMelt).toEqual(['complete', 'complete']);
  });
});
