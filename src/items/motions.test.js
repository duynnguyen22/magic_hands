import { describe, it, expect } from 'vitest';
import { MOTIONS, startLunge } from './motions.js';

const WORLD = { groundY: -4, halfWidth: 8, edgeMargin: 1, gravity: 18, wind: 0, flyS: 0.6 };
const makeObj = (x = 0, y = 0) => ({ position: { x, y, z: 0 } });

function flyState(from, target) {
  return { flight: 0, squash: 0, from, target: () => target.v };
}

describe('fly motion', () => {
  it('reaches the target after flyS and squashes once', () => {
    const obj = makeObj(-3, 2);
    const target = { v: { x: 2, y: 1 } };
    const state = flyState({ x: -3, y: 2 }, target);
    MOTIONS.fly.step(obj, state, 0.6, 0, WORLD);
    expect(obj.position.x).toBeCloseTo(2);
    expect(obj.position.y).toBeCloseTo(1);
    expect(state.squash).toBe(1);

    state.squash = 0.2; // decayed by the look pass; must not be re-triggered
    MOTIONS.fly.step(obj, state, 0.1, 0, WORLD);
    expect(state.squash).toBe(0.2);
  });

  it('arcs above the straight line mid-flight', () => {
    const obj = makeObj(0, 0);
    const state = flyState({ x: 0, y: 0 }, { v: { x: 4, y: 0 } });
    MOTIONS.fly.step(obj, state, 0.3, 0, WORLD);
    expect(obj.position.x).toBeCloseTo(2);
    expect(obj.position.y).toBeGreaterThan(1);
  });

  it('follows a moving target (window resize)', () => {
    const obj = makeObj();
    const target = { v: { x: 2, y: 1 } };
    const state = flyState({ x: 0, y: 0 }, target);
    MOTIONS.fly.step(obj, state, 0.6, 0, WORLD);
    target.v = { x: -1, y: 3 };
    MOTIONS.fly.step(obj, state, 0.016, 0, WORLD);
    expect(obj.position.x).toBeCloseTo(-1);
    expect(obj.position.y).toBeCloseTo(3);
  });
});

describe('tumble motion', () => {
  function runTumble(seconds, x = 0, vx = null) {
    const obj = makeObj(x, 0);
    const state = { vx: 0, vy: 0, melt: 0 };
    MOTIONS.tumble.init(state);
    if (vx !== null) state.vx = vx; // init picks a random side; pin it for the wall test
    const dt = 1 / 60;
    for (let i = 0; i < seconds * 60; i++) MOTIONS.tumble.step(obj, state, dt, 0, WORLD);
    return { obj, state };
  }

  it('leaves the screen and marks itself for removal', () => {
    const { state } = runTumble(2);
    expect(state.melt).toBe(1);
  });

  it('is not marked for removal right away', () => {
    expect(runTumble(0.1).state.melt).toBe(0);
  });

  it('ignores the side walls', () => {
    const { obj } = runTumble(0.5, 7.5, 6);
    expect(Math.abs(obj.position.x)).toBeGreaterThan(WORLD.halfWidth - WORLD.edgeMargin);
  });
});

describe('lunge motion', () => {
  const TIMING = { LUNGE_S: 1, HOLD_S: 1, RETURN_S: 1 };
  const DT = 0.05;

  function pinned() {
    const obj = { position: { x: 3, y: -2, z: 0.5 } };
    const state = { motion: 'fly', landed: true, flight: 0.6, size: 1, target: () => ({ x: 3, y: -2 }) };
    startLunge(state, { from: obj.position, to: { x: 5, y: 0, z: 0 }, peakScale: 4, timing: TIMING });
    return { obj, state };
  }

  function run(obj, state, seconds) {
    const world = { ...WORLD, flyS: 0.6 };
    for (let i = 0; i < Math.round(seconds / DT); i++) MOTIONS[state.motion].step(obj, state, DT, 0, world);
  }

  it('grows to the peak at the lunge point after LUNGE_S', () => {
    const { obj, state } = pinned();
    run(obj, state, 1);
    expect(obj.position.x).toBeCloseTo(5, 2);
    expect(obj.position.y).toBeCloseTo(0, 2);
    expect(state.size).toBeCloseTo(4, 2);
  });

  it('holds at the peak until HOLD_S is over', () => {
    const { obj, state } = pinned();
    run(obj, state, 1.9);
    expect(obj.position.x).toBeCloseTo(5, 2);
    expect(obj.position.y).toBeCloseTo(0, 2);
    expect(state.size).toBeCloseTo(4, 2);
  });

  it('returns to its spot at its base size and pins there as fly', () => {
    const { obj, state } = pinned();
    run(obj, state, 3.05);
    expect(obj.position.x).toBeCloseTo(3, 2);
    expect(obj.position.y).toBeCloseTo(-2, 2);
    expect(obj.position.z).toBeCloseTo(0.5, 2);
    expect(state.size).toBeCloseTo(1, 2);
    expect(state.motion).toBe('fly');
    expect(state.landed).toBe(true);
    expect(state.lunge).toBeUndefined();
  });

  it('restarting mid-lunge keeps the original base size', () => {
    const { obj, state } = pinned();
    run(obj, state, 1);
    startLunge(state, { from: obj.position, to: { x: 5, y: 0, z: 0 }, peakScale: 4, timing: TIMING });
    expect(state.lunge.baseSize).toBe(1);
    expect(state.lunge.peakSize).toBe(4);
  });

  it('restarting mid-lunge still returns to the pinned depth', () => {
    const { obj, state } = pinned();
    run(obj, state, 0.5);
    startLunge(state, { from: obj.position, to: { x: 5, y: 0, z: 0 }, peakScale: 4, timing: TIMING });
    run(obj, state, 3.05);
    expect(obj.position.x).toBeCloseTo(3, 2);
    expect(obj.position.y).toBeCloseTo(-2, 2);
    expect(obj.position.z).toBeCloseTo(0.5, 2);
    expect(state.size).toBeCloseTo(1, 2);
    expect(state.motion).toBe('fly');
  });
});
