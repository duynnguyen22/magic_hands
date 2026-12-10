import { describe, expect, it } from 'vitest';
import { bindKeyboard, keyForItem, keyToAction } from './keyboard.js';

describe('keyToAction', () => {
  it.each([
    ['1', 'tree'], ['2', 'snowman'], ['3', 'gift'], ['4', 'candy'], ['5', 'star'], ['6', 'hat'],
  ])('key %s spawns a %s inside the screen', (key, item) => {
    const action = keyToAction(key);
    expect(action).toMatchObject({ type: 'spawn', item });
    expect(action.at.x).toBeGreaterThanOrEqual(0);
    expect(action.at.x).toBeLessThanOrEqual(1);
  });

  it.each([
    ['7', 'hearts'], ['0', 'melt'], ['b', 'blizzard'], ['B', 'blizzard'], ['m', 'toggleMute'],
  ])('key %s → %s', (key, type) => {
    expect(keyToAction(key)).toMatchObject({ type });
  });

  it.each([
    ['c', 'cardStart'], ['C', 'cardStart'], ['Escape', 'leave'], ['h', 'toggleHideMe'],
    ['g', 'gameStart'], ['G', 'gameStart'], ['d', 'gameDaily'], ['D', 'gameDaily'],
  ])('key %s → %s', (key, type) => {
    expect(keyToAction(key)).toEqual({ type });
  });

  it('ignores unmapped keys', () => {
    expect(keyToAction('x')).toBeNull();
    expect(keyToAction('Enter')).toBeNull();
  });

  it('V starts a race', () => expect(keyToAction('v')).toEqual({ type: 'raceStart' }));
  it('? starts the tour (Shift+/ on most keyboards)', () => expect(keyToAction('?', { shift: true, code: 'Slash' })).toEqual({ type: 'tourStart' }));
  it('Shift makes the right player: the digit comes from the key code, not "!"', () => {
    expect(keyToAction('!', { shift: true, code: 'Digit1' })).toMatchObject({ type: 'spawn', item: 'tree', player: 1 });
    expect(keyToAction('B', { shift: true, code: 'KeyB' })).toEqual({ type: 'blizzard', player: 1 });
    expect(keyToAction('&', { shift: true, code: 'Digit7' })).toMatchObject({ type: 'hearts', player: 1 });
  });
  it('without Shift an action carries no player', () => expect(keyToAction('1')).not.toHaveProperty('player'));
  it('Shift does not change toggles', () => expect(keyToAction('M', { shift: true, code: 'KeyM' })).toEqual({ type: 'toggleMute' }));
});

describe('keyForItem', () => {
  it.each([
    ['tree', '1'], ['snowman', '2'], ['gift', '3'], ['candy', '4'], ['star', '5'], ['hat', '6'],
  ])('%s is spawned by key %s', (item, key) => {
    expect(keyForItem(item)).toBe(key);
    expect(keyToAction(key)).toMatchObject({ type: 'spawn', item });
  });

  it('returns null for an item no key spawns', () => {
    expect(keyForItem('reindeer')).toBeNull();
  });
});

describe('bindKeyboard', () => {
  /** Dispatches a keydown whose key/repeat/target are faked (own props shadow Event's getters). */
  function press(target, key, { repeat = false, from = {}, code, shiftKey = false } = {}) {
    const event = new Event('keydown');
    Object.defineProperties(event, {
      key: { value: key },
      code: { value: code },
      shiftKey: { value: shiftKey },
      repeat: { value: repeat },
      target: { value: from },
    });
    target.dispatchEvent(event);
  }

  function setup() {
    const target = new EventTarget();
    const actions = [];
    const unbind = bindKeyboard(target, (a) => actions.push(a));
    return { target, actions, unbind };
  }

  it('sends the mapped action', () => {
    const { target, actions } = setup();
    press(target, 'c');
    expect(actions).toEqual([{ type: 'cardStart' }]);
  });

  it.each([
    ['an input', { tagName: 'INPUT' }],
    ['a textarea', { tagName: 'TEXTAREA' }],
    ['a contenteditable', { tagName: 'DIV', isContentEditable: true }],
  ])('ignores keys typed into %s', (_, from) => {
    const { target, actions } = setup();
    ['m', 'c', 'h', '0', '1', 'Escape'].forEach((key) => press(target, key, { from }));
    expect(actions).toEqual([]);
  });

  it('Shift + a digit key spawns for player 1', () => {
    const { target, actions } = setup();
    press(target, '!', { code: 'Digit1', shiftKey: true });
    expect(actions).toMatchObject([{ type: 'spawn', item: 'tree', player: 1 }]);
  });

  it('ignores auto-repeat for toggles and other non-spawn actions', () => {
    const { target, actions } = setup();
    ['h', 'c', 'Escape', 'm', 'b', '0', '7'].forEach((key) => press(target, key, { repeat: true }));
    expect(actions).toEqual([]);
  });

  it('keeps spawning while a number key is held', () => {
    const { target, actions } = setup();
    press(target, '1');
    press(target, '1', { repeat: true });
    expect(actions.map((a) => a.item)).toEqual(['tree', 'tree']);
  });

  it('stops after unbind', () => {
    const { target, actions, unbind } = setup();
    unbind();
    press(target, 'c');
    expect(actions).toEqual([]);
  });
});
