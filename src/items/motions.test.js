import { describe, it, expect } from 'vitest';
import { MOTIONS } from './motions.js';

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
