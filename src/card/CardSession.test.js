import { describe, expect, it } from 'vitest';
import { CardSession } from './CardSession.js';

const makeTemplate = () => ({
  id: 't',
  spots: [
    { id: 'tree-l', item: 'tree', x: 0.1, y: 0.9, size: 0.6 },
    { id: 'tree-r', item: 'tree', x: 0.9, y: 0.9, size: 0.6 },
    { id: 'star', item: 'star', x: 0.1, y: 0.2, size: 0.5 },
  ],
});

describe('CardSession', () => {
  it('places into the first empty spot of that kind', () => {
    const s = new CardSession(makeTemplate());
    expect(s.place('tree').id).toBe('tree-l');
    expect(s.place('tree').id).toBe('tree-r');
  });
  it('rejects a kind with no empty spot or not on the card', () => {
    const s = new CardSession(makeTemplate());
    s.place('tree');
    s.place('tree');
    expect(s.place('tree')).toBeNull();
    expect(s.place('hat')).toBeNull();
  });
  it('two of the same item with one spot left: first placed, second rejected', () => {
    const s = new CardSession(makeTemplate());
    s.place('tree');
    expect(s.place('tree').id).toBe('tree-r');
    expect(s.place('tree')).toBeNull();
  });
  it('nextSpot is the first empty spot in template order; null when complete', () => {
    const s = new CardSession(makeTemplate());
    expect(s.nextSpot.id).toBe('tree-l');
    s.place('star');
    expect(s.nextSpot.id).toBe('tree-l');
    s.place('tree');
    expect(s.nextSpot.id).toBe('tree-r');
    s.place('tree');
    expect(s.nextSpot).toBeNull();
  });
  it('isComplete only when every spot is filled; reset empties everything', () => {
    const s = new CardSession(makeTemplate());
    s.place('tree');
    s.place('tree');
    expect(s.isComplete).toBe(false);
    s.place('star');
    expect(s.isComplete).toBe(true);
    expect(s.filledIds).toEqual(['tree-l', 'tree-r', 'star']);
    s.reset();
    expect(s.isComplete).toBe(false);
    expect(s.filledIds).toEqual([]);
  });
  it('does not mutate the template', () => {
    const t = makeTemplate();
    const copy = JSON.parse(JSON.stringify(t));
    const s = new CardSession(t);
    s.place('tree');
    s.reset();
    expect(t).toEqual(copy);
  });
});
