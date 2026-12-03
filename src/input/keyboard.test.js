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
    ['g', 'gameStart'], ['G', 'gameStart'],
  ])('key %s → %s', (key, type) => {
    expect(keyToAction(key)).toEqual({ type });
  });

  it('ignores unmapped keys', () => {
    expect(keyToAction('x')).toBeNull();
    expect(keyToAction('Enter')).toBeNull();
  });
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
  function press(target, key, { repeat = false, from = {} } = {}) {
    const event = new Event('keydown');
    Object.defineProperties(event, {
      key: { value: key },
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
