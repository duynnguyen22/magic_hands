import { describe, expect, it } from 'vitest';
import { WipeTracker } from './WipeTracker.js';

const WIPE = { MIN_STROKE: 0.1, STROKE_GAP_MS: 200, STROKES: 3 };

/** Feeds palm x positions, one every `stepMs`, and returns every result. */
function feed(xs, { stepMs = 50, isPalm = true, tracker = new WipeTracker(WIPE), start = 0 } = {}) {
  return xs.map((x, i) => tracker.update(x, isPalm, start + i * stepMs));
}

describe('WipeTracker', () => {
  it('reports a wipe after three quick side-to-side sweeps', () => {
    expect(feed([0.3, 0.45, 0.3, 0.45])).toEqual(['none', 'wiping', 'wiping', 'wiped']);
  });

  it('works starting in either direction', () => {
    expect(feed([0.6, 0.45, 0.6, 0.45]).at(-1)).toBe('wiped');
  });

  it('counts a long sweep once, however far it goes', () => {
    expect(feed([0.2, 0.32, 0.44, 0.56, 0.68])).toEqual(['none', 'wiping', 'wiping', 'wiping', 'wiping']);
  });

  it('ignores jitter smaller than MIN_STROKE', () => {
    expect(feed([0.3, 0.35, 0.3, 0.35, 0.3])).toEqual(Array(5).fill('none'));
  });

  it('ignores a slow drift', () => {
    const drift = Array.from({ length: 10 }, (_, i) => 0.3 + i * 0.02);
    expect(feed(drift, { stepMs: 100 })).toEqual(Array(10).fill('none'));
  });

  it('starts over when the next sweep comes later than STROKE_GAP_MS', () => {
    const tracker = new WipeTracker(WIPE);
    feed([0.3, 0.45, 0.3], { tracker });
    expect(tracker.update(0.45, true, 400)).toBe('none');
  });

  it('starts over when the hand stops being an open palm', () => {
    const tracker = new WipeTracker(WIPE);
    feed([0.3, 0.45, 0.3], { tracker });
    expect(tracker.update(0.3, false, 150)).toBe('none');
    expect(feed([0.45, 0.3], { tracker, start: 200 })).toEqual(['wiping', 'wiping']); // sweeps 1 and 2 again
  });

  it('needs fresh sweeps for the next wipe', () => {
    const tracker = new WipeTracker(WIPE);
    feed([0.3, 0.45, 0.3, 0.45], { tracker });
    expect(feed([0.3, 0.45], { tracker, start: 200 })).toEqual(['wiping', 'wiping']);
  });
});
