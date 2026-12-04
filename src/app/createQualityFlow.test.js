import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { createQualityFlow } from './createQualityFlow.js';

const LEVELS = [
  { PIXEL_RATIO: 2, SNOW: 1, DETECT_EVERY: 1 },
  { PIXEL_RATIO: 1.25, SNOW: 0.6, DETECT_EVERY: 1 },
  { PIXEL_RATIO: 1, SNOW: 0.35, DETECT_EVERY: 2 },
];

/** A governor that steps to `level` on the first update, and fakes for what a level changes. */
function setup(level) {
  let pending = level;
  const governor = { update: vi.fn(() => { const l = pending; pending = null; return l; }), fps: 17.6 };
  const deps = {
    governor, stage: { setMaxPixelRatio: vi.fn() }, snow: { setDensity: vi.fn() },
    handInput: { setDetectEvery: vi.fn() }, track: vi.fn(), levels: LEVELS,
  };
  return { deps, flow: createQualityFlow(deps) };
}

describe('createQualityFlow', () => {
  it('feeds the governor the real frame time', () => {
    const { deps, flow } = setup(null);
    flow.update(0.04);
    expect(deps.governor.update).toHaveBeenCalledWith(0.04);
    expect(deps.stage.setMaxPixelRatio).not.toHaveBeenCalled();
  });

  it('applies a lower level to the renderer, the snow and the hand detection, and counts it', () => {
    const { deps, flow } = setup(2);
    flow.update(0.07);
    expect(deps.stage.setMaxPixelRatio).toHaveBeenCalledWith(1);
    expect(deps.snow.setDensity).toHaveBeenCalledWith(0.35);
    expect(deps.handInput.setDetectEvery).toHaveBeenCalledWith(2);
    expect(deps.track).toHaveBeenCalledWith(EVENTS.QUALITY_LOWERED, { level: 2, fps: 18 });
  });
});
