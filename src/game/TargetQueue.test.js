import { describe, expect, it } from 'vitest';
import { TargetQueue } from './TargetQueue.js';
import { seededRng } from '../utils/seededRng.js';

const RULES = {
  ITEMS: ['tree', 'snowman', 'gift'], BONUS_KINDS: ['hearts', 'blizzard'], BONUS_CHANCE: 0,
  BONUS_MIN_START_S: 0, BONUS_GAP_S: 0, BLIZZARD_REST_S: 5,
};

describe('TargetQueue', () => {
  it('previews the target that comes next', () => {
    const queue = new TargetQueue(seededRng(7), RULES);
    let current = queue.next({ current: null, elapsedS: 0, lastBlizzardS: -Infinity });
    for (let i = 0; i < 10; i++) {
      const previewed = queue.upcoming;
      current = queue.next({ current, elapsedS: i, lastBlizzardS: -Infinity });
      expect(current).toBe(previewed);
    }
  });

  it('never previews the current item again', () => {
    const queue = new TargetQueue(seededRng(3), RULES);
    let current = queue.next({ current: null, elapsedS: 0, lastBlizzardS: -Infinity });
    for (let i = 0; i < 20; i++) {
      expect(queue.upcoming.item).not.toBe(current.item);
      current = queue.next({ current, elapsedS: i, lastBlizzardS: -Infinity });
    }
  });

  it('the same seed gives the same sequence', () => {
    const run = (seed) => {
      const queue = new TargetQueue(seededRng(seed), RULES);
      const seen = [];
      let current = null;
      for (let i = 0; i < 8; i++) seen.push((current = queue.next({ current, elapsedS: i, lastBlizzardS: -Infinity })).item);
      return seen;
    };
    expect(run(42)).toEqual(run(42));
  });

  it('swaps a previewed blizzard that a stray wipe made unreachable', () => {
    const blizzardOnly = { ...RULES, BONUS_CHANCE: 1, BONUS_KINDS: ['blizzard'] };
    const queue = new TargetQueue(() => 0, blizzardOnly);
    const first = queue.next({ current: null, elapsedS: 10, lastBlizzardS: -Infinity });
    expect(first.kind).toBe('blizzard');
    // A wipe at 11 s starts the cooldown; the previewed target is drawn again.
    const second = queue.next({ current: first, elapsedS: 12, lastBlizzardS: 11 });
    expect(second.kind).toBe('item');
  });
});
