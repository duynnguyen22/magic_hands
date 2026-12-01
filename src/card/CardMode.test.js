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
const TIMING = { ...CARD, CELEBRATE_S: 1, STEP_S: 1, REPLACE_GRACE_S: 2 };

let calls;
let m;

function recordingHooks() {
  calls = { onPhase: [], onPlace: [], onReject: [], onCountdown: [], onCapture: [], onReset: [] };
  return Object.fromEntries(Object.keys(calls).map((k) => [k, (arg) => calls[k].push(arg)]));
}

const fill = (mode) => {
  mode.start('fixture');
  mode.offerItem('tree', 'A');
  mode.offerItem('star', 'B');
};

beforeEach(() => {
  m = new CardMode({ hooks: recordingHooks(), templates: { fixture: FIXTURE }, timing: TIMING });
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
    expect(calls.onReject[0]).toEqual({ item: 'hat', from: 'B' });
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
