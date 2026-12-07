import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { createHandInput } from './createHandInput.js';

const FRAME = { hands: [], aspect: 1 };
const SPAWN = { type: 'spawn', item: 'tree', at: { x: 0.5, y: 0.5 } };
const CURSOR = { at: { x: 0.2, y: 0.3 }, progress: 0.5 };
const SPAWN_B = { type: 'spawn', item: 'gift', at: { x: 0.7, y: 0.6 } };
const CURSOR_B = { at: { x: 0.8, y: 0.4 }, progress: 0.25 };
const HALF_A = { hands: [], aspect: 1, half: 'a' };
const HALF_B = { hands: [], aspect: 1, half: 'b' };

/** A fake per-player interpreter. */
function fakeInterp(actions, cursor, label) {
  return { update: vi.fn(() => ({ actions, cursors: [cursor], label })) };
}

/** Fakes around one camera frame: what the interpreter reads and what the card allows. */
function setup({ frame = FRAME, actions = [], tracker, showsCursors = true, isPickerOpen = false, isRace = false } = {}) {
  const deps = {
    video: {}, overlay: { draw: vi.fn() },
    interpreter: { update: vi.fn(() => ({ actions, cursors: [CURSOR], label: 'Open_Palm' })) },
    cursors: { set: vi.fn() }, stage: { toWorld: (p) => ({ ...p, z: 0 }) },
    card: { showsCursors, acceptsGestures: true }, picker: { isOpen: isPickerOpen },
    label: { textContent: '' }, dispatch: vi.fn(), events: { once: vi.fn() },
    race: { isActive: isRace },
    interpreters: [fakeInterp([SPAWN], CURSOR, 'A'), fakeInterp([SPAWN_B], CURSOR_B, 'B')],
    split: vi.fn(() => [HALF_A, HALF_B]),
    getTracker: () => (tracker === undefined ? { detect: vi.fn(() => frame) } : tracker),
  };
  return { deps, input: createHandInput(deps) };
}

describe('createHandInput', () => {
  it('sums up the frame for the coach: how many hands, and whether a gesture fired', () => {
    const twoHands = { hands: [{}, {}], aspect: 1 };
    expect(setup({ frame: twoHands, actions: [SPAWN] }).input.update(1000)).toEqual({ hands: 2, fired: true });
    expect(setup({ frame: twoHands }).input.update(1000)).toEqual({ hands: 2, fired: false });
    expect(setup({ frame: null }).input.update(1000)).toBeNull();
  });

  it('waits for the hand model and for a frame with hand data', () => {
    for (const opts of [{ tracker: null }, { frame: null }]) {
      const { deps, input } = setup(opts);
      input.update(1000);
      expect(deps.interpreter.update).not.toHaveBeenCalled();
    }
  });

  it('draws the hands, shows the label and dispatches the actions', () => {
    const { deps, input } = setup({ actions: [SPAWN] });
    input.update(1000);
    expect(deps.overlay.draw).toHaveBeenCalledWith(FRAME);
    expect(deps.interpreter.update).toHaveBeenCalledWith(FRAME, 1000);
    expect(deps.label.textContent).toBe('Open_Palm');
    expect(deps.dispatch).toHaveBeenCalledWith(SPAWN);
    expect(deps.cursors.set).toHaveBeenCalledWith([{ position: { ...CURSOR.at, z: 0 }, progress: 0.5 }]);
  });

  it('counts the first gesture when one fires, not on idle frames', () => {
    const idle = setup();
    idle.input.update(1000);
    expect(idle.deps.events.once).not.toHaveBeenCalled();
    const gesturing = setup({ actions: [SPAWN] });
    gesturing.input.update(1000);
    expect(gesturing.deps.events.once).toHaveBeenCalledWith(EVENTS.FIRST_GESTURE);
  });

  it('keeps poses off a card behind the layout picker', () => {
    const { deps, input } = setup({ actions: [SPAWN], isPickerOpen: true });
    input.update(1000);
    expect(deps.dispatch).not.toHaveBeenCalled();
  });

  it('hides the cursors while the card is being photographed', () => {
    const { deps, input } = setup({ showsCursors: false });
    input.update(1000);
    expect(deps.cursors.set).toHaveBeenCalledWith([]);
  });
});

describe('createHandInput: race', () => {
  it('in a race, each half goes to its own interpreter and its actions carry the player', () => {
    const { deps, input } = setup({ isRace: true });
    input.update(1000);
    expect(deps.interpreters[0].update).toHaveBeenCalledWith(HALF_A, 1000);
    expect(deps.interpreters[1].update).toHaveBeenCalledWith(HALF_B, 1000);
    expect(deps.dispatch).toHaveBeenCalledWith({ ...SPAWN, player: 0 });
    expect(deps.dispatch).toHaveBeenCalledWith({ ...SPAWN_B, player: 1 });
  });

  it('in a race the idle solo interpreter gets an empty frame, so no stale hold fires after the race', () => {
    const { deps, input } = setup({ isRace: true });
    input.update(1000);
    expect(deps.interpreter.update).toHaveBeenCalledWith({ hands: [], aspect: FRAME.aspect }, 1000);
  });

  it('in a race, a two-handed player keeps their colour slots: player 0 on 0 and 2, player 1 on 1 and 3', () => {
    const { deps, input } = setup({ isRace: true });
    deps.interpreters[0].update = vi.fn(() => ({ actions: [], cursors: [CURSOR, CURSOR], label: 'A' }));
    input.update(1000);
    const [slots] = deps.cursors.set.mock.calls.at(-1);
    const a = { position: { ...CURSOR.at, z: 0 }, progress: 0.5 };
    const b = { position: { ...CURSOR_B.at, z: 0 }, progress: 0.25 };
    expect(slots).toEqual([a, b, a, undefined]);
  });

  it("in a race, one hand each: player 0 in slot 0 (yellow), player 1 in slot 1 (cyan); the labels join", () => {
    const { deps, input } = setup({ isRace: true });
    input.update(1000);
    expect(deps.cursors.set).toHaveBeenCalledWith([
      { position: { ...CURSOR.at, z: 0 }, progress: 0.5 },
      { position: { ...CURSOR_B.at, z: 0 }, progress: 0.25 },
      undefined,
      undefined,
    ]);
    expect(deps.label.textContent).toBe('A  ·  B');
  });

  it('outside a race the single interpreter reads the frame and the race interpreters only see an empty frame', () => {
    const { deps, input } = setup({ actions: [SPAWN] });
    input.update(1000);
    expect(deps.interpreter.update).toHaveBeenCalledWith(FRAME, 1000);
    expect(deps.split).not.toHaveBeenCalled();
    const empty = { hands: [], aspect: FRAME.aspect };
    expect(deps.interpreters[0].update).toHaveBeenCalledWith(empty, 1000);
    expect(deps.interpreters[1].update).toHaveBeenCalledWith(empty, 1000);
    expect(deps.interpreters[0].update).not.toHaveBeenCalledWith(HALF_A, 1000);
  });
});

describe('createHandInput: quality', () => {
  it('reads the camera only every Nth frame when told to', () => {
    const detect = vi.fn(() => FRAME);
    const { input } = setup({ tracker: { detect } });
    input.setDetectEvery(2);
    for (let now = 1; now <= 6; now++) input.update(now);
    expect(detect).toHaveBeenCalledTimes(3);
  });
});
