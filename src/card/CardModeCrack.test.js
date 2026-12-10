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
  calls = { onPhase: [], onPlace: [], onReject: [], onCountdown: [], onCapture: [], onReset: [], onLunge: [], onCrack: [] };
  return Object.fromEntries(Object.keys(calls).map((k) => [k, (arg) => calls[k].push(arg)]));
}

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

describe('CardMode onCrack', () => {
  it('cracks once at the lunge peak, before the capture', () => {
    fillScare(m);
    m.update(2.9);
    expect(calls.onCrack).toEqual([]);
    m.update(0.1);
    expect(calls.onCrack).toEqual([{ spot: expect.objectContaining({ id: 'c' }) }]);
    expect(calls.onCapture).toEqual([]);
    m.update(0.5);
    expect(calls.onCrack).toHaveLength(1);
  });

  it('one huge frame still fires lunge, crack and capture, in that order', () => {
    const order = [];
    m = new CardMode({
      hooks: { onLunge: () => order.push('lunge'), onCrack: () => order.push('crack'), onCapture: () => order.push('capture') },
      templates: { scare: SCARE_FIXTURE }, timing: TIMING,
    });
    fillScare(m);
    m.update(10);
    expect(order).toEqual(['lunge', 'crack', 'capture']);
  });

  it('retake cracks again at STILL_S + LUNGE_S', () => {
    fillScare(m);
    m.update(4);
    m.captured();
    m.retake();
    m.update(1.9);
    expect(calls.onCrack).toHaveLength(1);
    m.update(0.1);
    expect(calls.onCrack).toHaveLength(2);
  });

  it.each(['exit', 'newCard'])('%s before the impact cancels the crack', (action) => {
    fillScare(m);
    m.update(2.5);
    m[action]();
    m.update(5);
    expect(calls.onCrack).toEqual([]);
  });

  it('a card without a scare finale never cracks', () => {
    m.start('fixture');
    m.offerItem('tree', 'A');
    m.offerItem('star', 'B');
    m.update(10);
    expect(calls.onCrack).toEqual([]);
  });
});
