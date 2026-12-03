import { describe, expect, it } from 'vitest';
import { DecorPlacement } from './DecorPlacement.js';

const CATALOG = { tree: { size: [1, 1] }, star: { size: [1, 1] } };
const SPOTS = [
  { id: 'tree', item: 'tree', x: 0.6, lift: 0, size: 1 },
  { id: 'star', item: 'star', x: 0.6, lift: 3, size: 0.5, base: 'tree' },
];
const CONFIG = { DESIGN_ASPECT: 1.6, MIN_FIT: 0.5 };

/** A stage whose view aspect can change, as on a window resize. */
function fakeStage(aspect) {
  const stage = {
    groundY: -4,
    viewSize: () => ({ w: 10 * aspect, h: 10 }),
    groundToWorld: ({ x, lift }) => ({ x, y: -4 + lift }),
    groundToScreen: ({ x, lift }) => ({ x: x * 100, y: lift }),
    setAspect: (a) => { aspect = a; },
  };
  return stage;
}

function placement(aspect = 1.6, scale = 2) {
  const stage = fakeStage(aspect);
  return { stage, p: new DecorPlacement({ stage, catalog: CATALOG, spots: SPOTS, config: CONFIG, scale }) };
}

describe('DecorPlacement', () => {
  it('keeps full size in a view as wide as the design, and shrinks narrower ones down to MIN_FIT', () => {
    expect(placement(1.6).p.size(SPOTS[0])).toBe(1);
    expect(placement(0.8).p.size(SPOTS[0])).toBeCloseTo(0.5);
    expect(placement(0.4).p.size(SPOTS[0])).toBeCloseTo(0.5);
    expect(placement(3).p.size(SPOTS[0])).toBe(1);
  });

  it('lifts a stacked spot by its base\'s builder units × the base\'s world scale', () => {
    const { p } = placement(1.6, 2);
    p.size(SPOTS[0]); // tree placed: spot size 1 × scale 2 × mean size 1 = 2 world units per builder unit
    expect(p.target(SPOTS[1])).toEqual({ x: 0.6, y: -4 + 3 * 2 });
    expect(p.screen(SPOTS[1])).toEqual({ x: 60, y: 6 });
    expect(p.target(SPOTS[0])).toEqual({ x: 0.6, y: -4 });
  });

  it('keeps the stack on its base after a resize, since placed pieces keep their size', () => {
    const { stage, p } = placement(1.6, 2);
    p.size(SPOTS[0]); // tree placed at fit 1
    stage.setAspect(0.8); // window narrowed: new pieces would be half size
    expect(p.target(SPOTS[1]).y).toBe(-4 + 3 * 2); // still the tree's real tip
  });

  it('uses the current fit for a base that has not been placed (the hint before it lands)', () => {
    const { p } = placement(0.8, 2);
    expect(p.target(SPOTS[1]).y).toBeCloseTo(-4 + 3 * 1);
  });

  it('forgets recorded sizes on reset', () => {
    const { stage, p } = placement(1.6, 2);
    p.size(SPOTS[0]);
    stage.setAspect(0.8);
    p.reset();
    expect(p.target(SPOTS[1]).y).toBeCloseTo(-4 + 3 * 1);
  });
});
