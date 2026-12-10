import { describe, expect, it } from 'vitest';
import { CARD } from '../config.js';
import { ITEM_CATALOG } from '../items/catalog.js';
import { CARD_TEMPLATES } from './templates.js';

describe('CARD_TEMPLATES', () => {
  it('has classic, cozy, party and surprise', () => {
    expect(Object.keys(CARD_TEMPLATES).sort()).toEqual(['classic', 'cozy', 'party', 'surprise']);
  });
  it.each(Object.values(CARD_TEMPLATES))('$id: a last-only spot is the final spot, and only on a scare card', (t) => {
    const lastOnly = t.spots.filter((s) => s.last);
    if (t.finale === 'scare') {
      expect(lastOnly).toHaveLength(1);
      expect(t.spots.at(-1).last).toBe(true);
    } else {
      expect(lastOnly).toHaveLength(0);
    }
  });
  it('surprise ends with the snowman', () => {
    expect(CARD_TEMPLATES.surprise.spots.at(-1).item).toBe('snowman');
  });
  it('the scare photo is taken while the snowman is still at its peak', () => {
    expect(CARD.SCARE.REACT_S).toBeLessThan(CARD.SCARE.HOLD_S);
  });
  it.each(Object.values(CARD_TEMPLATES))('$id: 5–6 spots, known items, unique ids', (t) => {
    expect(t.spots.length).toBeGreaterThanOrEqual(5);
    expect(t.spots.length).toBeLessThanOrEqual(6);
    t.spots.forEach((s) => expect(ITEM_CATALOG[s.item]).toBeDefined());
    expect(new Set(t.spots.map((s) => s.id)).size).toBe(t.spots.length);
  });
  it.each(Object.values(CARD_TEMPLATES))('$id: spots stay off the face and on the card', (t) => {
    const { x0, x1, y0, y1 } = CARD.FACE_ZONE;
    for (const s of t.spots) {
      expect(s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1).toBe(false);
      expect(s.x).toBeGreaterThanOrEqual(0.06);
      expect(s.x).toBeLessThanOrEqual(0.94);
      expect(s.y).toBeGreaterThanOrEqual(0.1);
      expect(s.y).toBeLessThanOrEqual(0.97);
    }
  });
  it.each(Object.values(CARD_TEMPLATES))('$id: has title, palette and frame', (t) => {
    expect(t.title).toBeTruthy();
    expect(Object.keys(t.palette).sort()).toEqual(['accent', 'frame', 'text', 'title']);
    expect(['candy', 'pine', 'confetti']).toContain(t.frame);
  });
  it('is deeply frozen', () => {
    const t = CARD_TEMPLATES.classic;
    expect(Object.isFrozen(CARD_TEMPLATES)).toBe(true);
    expect(Object.isFrozen(t)).toBe(true);
    expect(Object.isFrozen(t.palette)).toBe(true);
    expect(Object.isFrozen(t.spots)).toBe(true);
    expect(Object.isFrozen(t.spots[0])).toBe(true);
  });
});
