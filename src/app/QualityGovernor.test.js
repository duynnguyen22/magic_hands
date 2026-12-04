import { describe, expect, it } from 'vitest';
import { QualityGovernor } from './QualityGovernor.js';

const QUALITY = { MIN_FPS: 24, SLOW_HOLD_S: 3, EMA_WEIGHT: 0.5, MAX_SAMPLE_S: 0.25, LEVELS: [{}, {}, {}] };
const FAST = 1 / 60;
const SLOW = 1 / 15;

/** Feeds `seconds` worth of frames of length `dt`; returns every level the governor stepped to. */
function run(governor, dt, seconds) {
  const steps = [];
  for (let t = 0; t < seconds; t += dt) {
    const level = governor.update(dt);
    if (level !== null) steps.push(level);
  }
  return steps;
}

describe('QualityGovernor', () => {
  it('keeps the full look while frames are fast', () => {
    const governor = new QualityGovernor({ quality: QUALITY });
    expect(run(governor, FAST, 30)).toEqual([]);
    expect(governor.level).toBe(0);
  });

  it('steps down one level after SLOW_HOLD_S of slow frames, then waits again', () => {
    const governor = new QualityGovernor({ quality: QUALITY });
    expect(run(governor, SLOW, 2.5)).toEqual([]);
    expect(run(governor, SLOW, 1)).toEqual([1]); // about 3.5 s in: stepped at 3 s
    expect(run(governor, SLOW, 2)).toEqual([]); // the clock restarted at the step
    expect(run(governor, SLOW, 2)).toEqual([2]);
  });

  it('never goes below the last level, nor back up', () => {
    const governor = new QualityGovernor({ quality: QUALITY });
    expect(run(governor, SLOW, 20)).toEqual([1, 2]);
    expect(run(governor, FAST, 20)).toEqual([]);
    expect(governor.level).toBe(2);
  });

  it('forgives a short slow patch', () => {
    const governor = new QualityGovernor({ quality: QUALITY });
    run(governor, SLOW, 2);
    run(governor, FAST, 1);
    expect(run(governor, SLOW, 2)).toEqual([]);
  });

  it('ignores stalls (model load, a background tab)', () => {
    const governor = new QualityGovernor({ quality: QUALITY });
    expect(run(governor, 0.5, 10)).toEqual([]);
  });

  it('reports the smoothed frame rate', () => {
    const governor = new QualityGovernor({ quality: QUALITY });
    run(governor, SLOW, 1);
    expect(governor.fps).toBeCloseTo(15, 0);
  });
});
