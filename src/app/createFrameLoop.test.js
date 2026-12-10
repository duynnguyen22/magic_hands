import { describe, expect, it, vi } from 'vitest';
import { createFrameLoop } from './createFrameLoop.js';

const STEPS = [
  ['qualityFlow', 'update'], ['handInput', 'update'], ['coachFlow', 'update'], ['demoFlow', 'update'], ['decor', 'update'], ['card', 'update'], ['game', 'update'],
  ['gameHud', 'render'], ['race', 'update'], ['raceHud', 'render'], ['ambientFlow', 'update'], ['snow', 'update'], ['items', 'update'], ['bursts', 'update'],
  ['hearts', 'update'], ['cursors', 'update'], ['cardFlow', 'update'], ['decorFlow', 'update'],
  ['stage', 'render'], ['cardFlow', 'afterRender'],
];

/** Every module a fake that logs `name.method(args)` in call order. */
function setup({ isGameActive = true, isRaceActive = true, delta = 0.016 } = {}) {
  const log = [];
  const deps = { clock: { getDelta: () => delta, elapsedTime: 12 }, now: () => 5000, requestFrame: vi.fn() };
  for (const [name, method] of STEPS) {
    deps[name] ??= {};
    deps[name][method] = vi.fn((...args) => {
      log.push(`${name}.${method}`);
      return name === 'handInput' ? { hands: 1, fired: false } : undefined;
    });
  }
  deps.game.isActive = isGameActive;
  deps.race.isActive = isRaceActive;
  deps.snow.wind = 0.5;
  return { deps, log, loop: createFrameLoop({ ...deps, maxFrameDt: 0.05 }) };
}

describe('createFrameLoop', () => {
  it('runs every step in the documented order, rendering last and reading the photo right after', () => {
    const { log, loop } = setup();
    loop.tick();
    expect(log).toEqual(STEPS.map(([name, method]) => `${name}.${method}`));
  });

  it('asks for the next frame first, so a throwing step does not stop the loop', () => {
    const { deps, loop } = setup();
    loop.tick();
    expect(deps.requestFrame).toHaveBeenCalledWith(loop.tick);
  });

  it('gives the coach the hand input of the same frame', () => {
    const { deps, loop } = setup();
    loop.tick();
    expect(deps.handInput.update).toHaveBeenCalledWith(5000);
    expect(deps.coachFlow.update).toHaveBeenCalledWith(5000, { hands: 1, fired: false });
  });

  it('caps the frame step and passes the clocks each module takes', () => {
    const { deps, loop } = setup({ delta: 0.5 });
    loop.tick();
    expect(deps.qualityFlow.update).toHaveBeenCalledWith(0.5); // the real frame time, not the capped step
    expect(deps.demoFlow.update).toHaveBeenCalledWith(0.05);
    expect(deps.decor.update).toHaveBeenCalledWith(0.05);
    expect(deps.snow.update).toHaveBeenCalledWith(0.05, 12, 5000);
    expect(deps.items.update).toHaveBeenCalledWith(0.05, 12, 0.5);
    expect(deps.cursors.update).toHaveBeenCalledWith(12);
  });

  it('draws the game board only while a game is on', () => {
    const { deps, loop } = setup({ isGameActive: false });
    loop.tick();
    expect(deps.gameHud.render).not.toHaveBeenCalled();
  });

  it('draws the race board only while a race is on', () => {
    const { deps, loop } = setup({ isRaceActive: false });
    loop.tick();
    expect(deps.race.update).toHaveBeenCalledWith(0.016);
    expect(deps.raceHud.render).not.toHaveBeenCalled();
  });
});
