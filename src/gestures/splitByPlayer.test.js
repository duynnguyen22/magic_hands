import { describe, expect, it } from 'vitest';
import { splitByPlayer } from './splitByPlayer.js';

const hand = (key, x) => ({ key, gesture: 'None', score: 1, landmarks: [{ x, y: 0.5, z: 0 }] });

describe('splitByPlayer', () => {
  it('sends a hand to the half its wrist is in, as the players see it (mirrored)', () => {
    const [left, right] = splitByPlayer({ hands: [hand('Left', 0.8), hand('Right', 0.2)], aspect: 1.5 });
    expect(left.hands.map((h) => h.key)).toEqual(['Left']);
    expect(right.hands.map((h) => h.key)).toEqual(['Right']);
    expect(left.aspect).toBe(1.5);
    expect(right.aspect).toBe(1.5);
  });

  it('puts a wrist on the centre line in the left half only', () => {
    const [left, right] = splitByPlayer({ hands: [hand('Right', 0.5)], aspect: 1 });
    expect(left.hands).toHaveLength(1);
    expect(right.hands).toHaveLength(0);
  });

  it('keys each half by handedness alone, so "Right1" from the whole frame is "Right" in its half', () => {
    const [left, right] = splitByPlayer({ hands: [hand('Right', 0.8), hand('Right1', 0.2)], aspect: 1 });
    expect(left.hands[0].key).toBe('Right');
    expect(right.hands[0].key).toBe('Right');
  });

  it('keeps two same-handed hands in one half apart', () => {
    const [left] = splitByPlayer({ hands: [hand('Right', 0.9), hand('Right1', 0.7)], aspect: 1 });
    expect(left.hands.map((h) => h.key)).toEqual(['Right', 'Right1']);
  });

  it('gives two empty halves for an empty frame', () => {
    expect(splitByPlayer({ hands: [], aspect: 1 })).toEqual([
      { hands: [], aspect: 1 },
      { hands: [], aspect: 1 },
    ]);
  });
});
