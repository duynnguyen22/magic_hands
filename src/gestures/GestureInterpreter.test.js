import { describe, expect, it } from 'vitest';
import { GestureInterpreter } from './GestureInterpreter.js';

const TIMING = { HOLD_MS: 100, REPEAT_MS: 500, MIN_SCORE: 0.6, BLIZZARD_COOLDOWN_MS: 1000 };
const HEART = { HOLD_MS: 50, GRACE_MS: 200, REPEAT_MS: 1000 };
const PALM = { x: 0.3, y: 0.4 };

const landmarks = (palm = PALM) => Array.from({ length: 21 }, () => ({ ...palm, z: 0 }));
const hand = (gesture, { key = 'Right', score = 0.9, palm } = {}) => ({ key, gesture, score, landmarks: landmarks(palm) });
const frame = (...hands) => ({ hands, aspect: 4 / 3 });

function interpreter({ heart = () => false } = {}) {
  return new GestureInterpreter({ timing: TIMING, heart: HEART, detectHeart: heart });
}

describe('GestureInterpreter: single hand', () => {
  it('fires only after the gesture is held for HOLD_MS', () => {
    const gi = interpreter();
    expect(gi.update(frame(hand('Open_Palm')), 0).actions).toEqual([]);
    expect(gi.update(frame(hand('Open_Palm')), 99).actions).toEqual([]);
    expect(gi.update(frame(hand('Open_Palm')), 100).actions).toEqual([{ type: 'spawn', item: 'tree', at: PALM }]);
  });

  it('repeats every REPEAT_MS while held, not every frame', () => {
    const gi = interpreter();
    gi.update(frame(hand('Closed_Fist')), 0);
    gi.update(frame(hand('Closed_Fist')), 100); // first fire
    expect(gi.update(frame(hand('Closed_Fist')), 400).actions).toEqual([]);
    expect(gi.update(frame(hand('Closed_Fist')), 600).actions).toHaveLength(1);
  });

  it('restarts the hold timer when the gesture changes', () => {
    const gi = interpreter();
    gi.update(frame(hand('Victory')), 0);
    gi.update(frame(hand('Thumb_Up')), 90);
    expect(gi.update(frame(hand('Thumb_Up')), 150).actions).toEqual([]);
    expect(gi.update(frame(hand('Thumb_Up')), 190).actions[0]).toMatchObject({ type: 'spawn', item: 'candy' });
  });

  it('ignores low-confidence gestures', () => {
    const gi = interpreter();
    gi.update(frame(hand('Open_Palm', { score: 0.3 })), 0);
    expect(gi.update(frame(hand('Open_Palm', { score: 0.3 })), 500).actions).toEqual([]);
  });

  it('maps thumb down to melt', () => {
    const gi = interpreter();
    gi.update(frame(hand('Thumb_Down')), 0);
    expect(gi.update(frame(hand('Thumb_Down')), 100).actions[0]).toMatchObject({ type: 'melt' });
  });

  it('reports hold progress on the cursor and the gesture in the label', () => {
    const gi = interpreter();
    gi.update(frame(hand('Pointing_Up')), 0);
    const result = gi.update(frame(hand('Pointing_Up')), 50);
    expect(result.cursors).toEqual([{ at: PALM, progress: 0.5 }]);
    expect(result.label).toContain('⭐');
  });

  it('shows the idle label with no hands', () => {
    expect(interpreter().update(frame(), 0).label).toBe('Show me a hand ✋');
  });
});

describe('GestureInterpreter: two hands', () => {
  const twoPalms = () => frame(hand('Open_Palm', { key: 'Left' }), hand('Open_Palm', { key: 'Right' }));

  it('two open palms start a blizzard instead of spawning trees', () => {
    const gi = interpreter();
    expect(gi.update(twoPalms(), 0).actions).toEqual([{ type: 'blizzard' }]);
    expect(gi.update(twoPalms(), 200).actions).toEqual([]); // no trees, cooldown active
    expect(gi.update(twoPalms(), 1001).actions).toEqual([{ type: 'blizzard' }]);
  });

  it('a hand heart fires hearts and suppresses single-hand gestures', () => {
    const gi = interpreter({ heart: () => true });
    const heart = () => frame(hand('Closed_Fist', { key: 'Left' }), hand('Closed_Fist', { key: 'Right' }));
    expect(gi.update(heart(), 0).actions).toEqual([]);
    const result = gi.update(heart(), 200);
    expect(result.actions).toEqual([{ type: 'hearts', at: { x: PALM.x, y: PALM.y } }]);
    expect(result.label).toContain('Hand heart');
  });

  it('a heart survives a brief tracking dropout within GRACE_MS', () => {
    let visible = true;
    const gi = interpreter({ heart: () => visible });
    const pair = () => frame(hand('None', { key: 'Left' }), hand('None', { key: 'Right' }));
    gi.update(pair(), 0);
    visible = false;
    gi.update(frame(hand('Closed_Fist')), 30); // one hand lost for a moment
    const result = gi.update(frame(hand('Closed_Fist')), 60);
    expect(result.actions).toEqual([{ type: 'hearts', at: { x: PALM.x, y: PALM.y } }]);
  });

  it('the heart ends after GRACE_MS without detection', () => {
    let visible = true;
    const gi = interpreter({ heart: () => visible });
    const pair = () => frame(hand('None', { key: 'Left' }), hand('None', { key: 'Right' }));
    gi.update(pair(), 0);
    visible = false;
    expect(gi.update(pair(), 250).label).not.toContain('Hand heart');
  });
});
