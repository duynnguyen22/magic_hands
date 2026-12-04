import { describe, expect, it } from 'vitest';
import { RushPractice } from './RushPractice.js';

const spawn = (item) => ({ type: 'spawn', item, at: { x: 0.5, y: 0.5 } });

/** A practice whose hooks record what they were told. */
function setup() {
  const seen = { onPractice: [], onPracticeHit: [], onPracticeEnd: [] };
  const hooks = Object.fromEntries(Object.keys(seen).map((k) => [k, (e) => seen[k].push(e)]));
  return { seen, practice: new RushPractice(hooks) };
}

describe('RushPractice', () => {
  it('goes through the items in order and ends after the last', () => {
    const { seen, practice } = setup();
    practice.start(['tree', 'gift']);
    expect(practice.offer(spawn('gift'))).toBe('ignored');
    expect(practice.offer(spawn('tree'))).toBe('hit');
    expect(practice.offer(spawn('gift'))).toBe('hit');
    expect(practice.isOn).toBe(false);
    expect(seen.onPractice.map((e) => [e.target.item, e.step, e.total])).toEqual([['tree', 1, 2], ['gift', 2, 2]]);
    expect(seen.onPracticeEnd).toEqual([{ skipped: false }]);
  });

  it('tells the hooks only about a skip, not a quiet reset', () => {
    const { seen, practice } = setup();
    practice.start(['tree']);
    practice.stop();
    practice.start(['tree']);
    practice.stop({ skipped: true });
    practice.stop({ skipped: true });
    expect(seen.onPracticeEnd).toEqual([{ skipped: true }]);
    expect(practice.offer(spawn('tree'))).toBe('ignored');
  });
});
