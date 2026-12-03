import { describe, expect, it } from 'vitest';
import { gestureForItem } from './gestureMap.js';
import { ITEM_CATALOG } from '../items/catalog.js';

describe('gestureForItem', () => {
  it('finds the emoji for every catalog item', () => {
    for (const item of Object.keys(ITEM_CATALOG)) expect(gestureForItem(item)).toMatch(/\p{Emoji}/u);
    expect(gestureForItem('tree')).toBe('✋');
    expect(gestureForItem('candy')).toBe('✌️'); // two hooked fingers, like the pair of canes
    expect(gestureForItem('gift')).toBe('👍');
    expect(gestureForItem('nope')).toBeNull();
  });
});
