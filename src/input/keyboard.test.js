import { describe, expect, it } from 'vitest';
import { keyToAction } from './keyboard.js';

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
    ['c', 'cardStart'], ['C', 'cardStart'], ['Escape', 'cardExit'], ['h', 'toggleHideMe'],
  ])('key %s → %s', (key, type) => {
    expect(keyToAction(key)).toEqual({ type });
  });

  it('ignores unmapped keys', () => {
    expect(keyToAction('x')).toBeNull();
    expect(keyToAction('Enter')).toBeNull();
  });
});
