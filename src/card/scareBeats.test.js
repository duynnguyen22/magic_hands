import { describe, expect, it } from 'vitest';
import { STRIP_SNAPS, scareBeats } from './scareBeats.js';

const SCARE = { LUNGE_S: 0.5, REACT_S: 0.4, STRIP_LEAD_S: 0.25 };

describe('scareBeats', () => {
  it('snaps calm, mid-lunge and impact frames around the lunge, crack and capture', () => {
    expect(scareBeats(1, SCARE)).toEqual([
      { atS: 0.75, kind: 'snap', index: 0 },
      { atS: 1, kind: 'lunge' },
      { atS: 1.25, kind: 'snap', index: 1 },
      { atS: 1.5, kind: 'crack' },
      { atS: 1.5, kind: 'snap', index: 2 },
      { atS: 1.9, kind: 'capture' },
    ]);
  });

  it('never snaps before the scare starts, and keeps time order', () => {
    const beats = scareBeats(0.1, SCARE);
    expect(beats[0]).toEqual({ atS: 0, kind: 'snap', index: 0 });
    expect(beats.map((b) => b.atS)).toEqual([...beats.map((b) => b.atS)].sort((a, b) => a - b));
  });

  it('has one snap per strip frame before the capture', () => {
    expect(scareBeats(1, SCARE).filter((b) => b.kind === 'snap')).toHaveLength(STRIP_SNAPS);
  });
});
