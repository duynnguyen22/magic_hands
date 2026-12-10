import { beforeEach, describe, expect, it } from 'vitest';
import { CARD } from '../config.js';
import { CardMode } from './CardMode.js';

const FIXTURE = Object.freeze({
  id: 'fixture',
  spots: Object.freeze([
    Object.freeze({ id: 'a', item: 'tree', x: 0.1, y: 0.1, size: 1 }),
    Object.freeze({ id: 'b', item: 'star', x: 0.9, y: 0.1, size: 1 }),
  ]),
});
const SCARE_FIXTURE = Object.freeze({
  id: 'scare',
  finale: 'scare',
  spots: Object.freeze([
    Object.freeze({ id: 'a', item: 'tree', x: 0.1, y: 0.1, size: 1 }),
    Object.freeze({ id: 'c', item: 'snowman', x: 0.5, y: 0.9, size: 1, last: true }),
  ]),
});
const TIMING = {
  ...CARD,
  CELEBRATE_S: 1,
  STEP_S: 1,
  REPLACE_GRACE_S: 2,
  FLY_S: 1,
  SCARE: { ...CARD.SCARE, STILL_S: 1, LUNGE_S: 1, REACT_S: 1 },
};

let calls;
let m;

function recordingHooks() {
  calls = { onPhase: [], onPlace: [], onReject: [], onCountdown: [], onCapture: [], onReset: [], onLunge: [], onSnap: [] };
  return Object.fromEntries(Object.keys(calls).map((k) => [k, (arg) => calls[k].push(arg)]));
}

const fill = (mode) => {
  mode.start('fixture');
  mode.offerItem('tree', 'A');
  mode.offerItem('star', 'B');
};

const fillScare = (mode) => {
  mode.start('scare');
  mode.offerItem('tree', 'A');
  mode.offerItem('snowman', 'S');
};

beforeEach(() => {
  m = new CardMode({
    hooks: recordingHooks(),
    templates: { fixture: FIXTURE, scare: SCARE_FIXTURE },
    timing: TIMING,
  });
});

describe('CardMode', () => {
  it('starts off and ignores items', () => {
    expect(m.phase).toBe('off');
    expect(m.offerItem('tree')).toBe('ignored');
  });

  it('throws on an unknown template', () => {
    expect(() => m.start('nope')).toThrow();
  });

  it('starts building and places / rejects items', () => {
    m.start('fixture');
    expect(m.phase).toBe('building');
    expect(calls.onPhase).toEqual(['building']);
    expect(m.offerItem('tree', 'A')).toBe('placed');
    expect(calls.onPlace[0]).toMatchObject({ item: 'tree', from: 'A' });
    expect(m.offerItem('hat', 'B')).toBe('rejected');
    expect(calls.onReject[0]).toEqual({ item: 'hat', from: 'B', reason: 'wrong' });
  });

  it('runs celebrate, 3,2,1, capture exactly once, then preview', () => {
    fill(m);
    expect(m.phase).toBe('celebrating');
    m.update(1);
    expect(calls.onCountdown).toEqual([3]);
    m.update(1); m.update(1);
    expect(calls.onCountdown).toEqual([3, 2, 1]);
    m.update(1);
    expect(m.phase).toBe('capturing');
    expect(calls.onCapture).toHaveLength(1);
    m.update(1);
    expect(calls.onCapture).toHaveLength(1);
    m.captured();
    expect(m.phase).toBe('preview');
  });

  it('pauses gestures and cursors after the card is complete', () => {
    expect(m.acceptsGestures).toBe(true);
    fill(m);
    expect(m.acceptsGestures).toBe(false);
    expect(m.showsCursors).toBe(false);
  });

  it('exit during the countdown cancels the capture', () => {
    fill(m); m.update(1); m.exit(); m.update(5);
    expect(calls.onCapture).toHaveLength(0);
    expect(m.phase).toBe('off');
    expect(calls.onReset).toHaveLength(1);
  });

  it('newCard during the countdown resets and cancels the capture', () => {
    fill(m); m.update(1); m.newCard(); m.update(5);
    expect(calls.onCapture).toHaveLength(0);
    expect(calls.onReset).toHaveLength(1);
    expect(m.phase).toBe('building');
    expect(m.session.filledIds).toEqual([]);
  });

  it('retake from preview counts down again with the same card', () => {
    fill(m); m.update(1); m.update(1); m.update(1); m.update(1); m.captured();
    calls.onCountdown.length = 0;
    m.retake();
    expect(m.phase).toBe('countdown');
    expect(calls.onCountdown).toEqual([3]);
    expect(m.session.isComplete).toBe(true);
  });

  it('hideMe is forced on without a camera', () => {
    const m2 = new CardMode({ hasCamera: () => false });
    expect(m2.hideMe).toBe(true);
  });

  it('toggleHideMe flips the flag and refreshes the view while active', () => {
    expect(m.toggleHideMe()).toBe(true);
    expect(calls.onPhase).toEqual([]);
    m.start('fixture');
    expect(m.toggleHideMe()).toBe(false);
    expect(calls.onPhase).toEqual(['building', 'building']);
  });

  it('ignores the same kind again while its pose is still held (no scolding)', () => {
    m.start('fixture');
    m.offerItem('tree', 'A');
    m.update(1.4); // a held pose repeats after GESTURE.REPEAT_MS
    expect(m.offerItem('tree', 'A')).toBe('ignored');
    expect(calls.onReject).toEqual([]);
  });

  it('keeps ignoring a pose held longer than the grace time', () => {
    m.start('fixture');
    m.offerItem('tree', 'A');
    for (let i = 0; i < 4; i++) {
      m.update(1.4);
      expect(m.offerItem('tree', 'A')).toBe('ignored');
    }
    expect(calls.onReject).toEqual([]);
  });

  it('rejects the same kind once the grace time has passed', () => {
    m.start('fixture');
    m.offerItem('tree', 'A');
    m.update(2);
    expect(m.offerItem('tree', 'A')).toBe('rejected');
    expect(calls.onReject).toHaveLength(1);
  });

  it('still rejects a kind that was not just placed', () => {
    m.start('fixture');
    m.offerItem('tree', 'A');
    expect(m.offerItem('hat', 'A')).toBe('rejected');
  });

  it('forgets recent placements when a new card starts', () => {
    const starOnly = { id: 'starOnly', spots: [{ id: 's', item: 'star', x: 0.5, y: 0.1, size: 1 }] };
    const m2 = new CardMode({ hooks: recordingHooks(), templates: { fixture: FIXTURE, starOnly }, timing: TIMING });
    m2.start('fixture');
    m2.offerItem('tree', 'A');
    m2.start('starOnly');
    expect(m2.offerItem('tree', 'A')).toBe('rejected'); // this card never had a tree
  });
});

describe('CardMode scare finale', () => {
  it('rejects the snowman with reason "last" until the rest of a scare card is full', () => {
    m.start('scare');
    expect(m.offerItem('snowman', 'S')).toBe('rejected');
    expect(calls.onReject[0]).toEqual({ item: 'snowman', from: 'S', reason: 'last' });
    expect(m.phase).toBe('building');
  });
  it('the first scare waits for the snowman to land: no onLunge before FLY_S + STILL_S', () => {
    fillScare(m);
    m.update(1.9);
    expect(calls.onLunge).toEqual([]);
    m.update(0.1);
    expect(calls.onLunge).toHaveLength(1);
  });
  it('a scare card lunges after landing plus the still beat and captures at the reaction, with no countdown', () => {
    fillScare(m);
    expect(m.phase).toBe('scaring');
    expect(m.acceptsGestures).toBe(false);
    m.update(1);
    expect(calls.onLunge).toEqual([]);
    m.update(1);
    expect(calls.onLunge).toEqual([{ spot: expect.objectContaining({ id: 'c' }) }]);
    m.update(1); m.update(0.9);
    expect(calls.onCapture).toHaveLength(0);
    m.update(0.1);
    expect(m.phase).toBe('capturing');
    expect(calls.onCapture).toHaveLength(1);
    expect(calls.onLunge).toHaveLength(1);
    expect(calls.onCountdown).toEqual([]);
  });
  it('snaps three photobooth-strip frames around the lunge, all before the capture', () => {
    fillScare(m);
    for (let i = 0; i < 40; i++) m.update(0.1);
    expect(calls.onSnap).toEqual([{ index: 0 }, { index: 1 }, { index: 2 }]);
    expect(calls.onCapture).toHaveLength(1);
  });
  it('retake on a scare card scares again after STILL_S only (the snowman is already in place)', () => {
    fillScare(m); m.update(4); m.captured();
    m.retake();
    expect(m.phase).toBe('scaring');
    m.update(0.9);
    expect(calls.onLunge).toHaveLength(1);
    m.update(0.1);
    expect(calls.onLunge).toHaveLength(2);
    m.update(1.9);
    expect(calls.onCapture).toHaveLength(1);
    m.update(0.1);
    expect(calls.onCapture).toHaveLength(2);
    expect(calls.onCountdown).toEqual([]);
  });
  it.each(['exit', 'newCard'])('%s during the scare cancels the lunge and the capture', (action) => {
    fillScare(m); m.update(0.5);
    m[action]();
    m.update(5);
    expect(calls.onLunge).toEqual([]);
    expect(calls.onCapture).toEqual([]);
  });
  it('a held snowman pose after the scare starts is ignored, not scolded', () => {
    fillScare(m);
    expect(m.offerItem('snowman', 'S')).toBe('ignored');
    expect(calls.onReject).toEqual([]);
  });
});
