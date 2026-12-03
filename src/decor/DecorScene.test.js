import { describe, expect, it, vi } from 'vitest';
import { DecorScene } from './DecorScene.js';

const FROM = { x: 0, y: 0 };
const ALL = ['tree', 'star', 'snowman', 'hat', 'candy', 'candy', 'gift', 'gift'];

function scene() {
  const hooks = { onPlace: vi.fn(), onReject: vi.fn(), onComplete: vi.fn(), onReset: vi.fn() };
  const decor = new DecorScene({ hooks, timing: { REPLACE_GRACE_S: 2 } });
  return { decor, hooks };
}

describe('DecorScene: placing', () => {
  it('starts building with the tree as the first hint', () => {
    const { decor } = scene();
    expect(decor.phase).toBe('building');
    expect(decor.nextSpot?.id).toBe('tree');
  });

  it('places an item on its spot and tells the hooks where', () => {
    const { decor, hooks } = scene();
    expect(decor.offerItem('tree', FROM)).toBe('placed');
    expect(hooks.onPlace).toHaveBeenCalledWith({ spot: expect.objectContaining({ id: 'tree' }), item: 'tree', from: FROM });
    expect(decor.filledIds).toEqual(['tree']);
  });

  it('rejects the star while the tree is missing', () => {
    const { decor, hooks } = scene();
    expect(decor.offerItem('star', FROM)).toBe('rejected');
    expect(hooks.onReject).toHaveBeenCalledWith({ item: 'star', from: FROM, reason: 'base' });
  });

  it('rejects a kind whose spots are all taken', () => {
    const { decor, hooks } = scene();
    decor.offerItem('candy', FROM);
    decor.update(2.1);
    decor.offerItem('candy', FROM);
    decor.update(2.1);
    expect(decor.offerItem('candy', FROM)).toBe('rejected');
    expect(hooks.onReject).toHaveBeenLastCalledWith({ item: 'candy', from: FROM, reason: 'full' });
  });
});

describe('DecorScene: held poses', () => {
  it('ignores a repeat of the kind just placed, with no hook', () => {
    const { decor, hooks } = scene();
    decor.offerItem('tree', FROM);
    decor.update(1);
    expect(decor.offerItem('tree', FROM)).toBe('ignored');
    expect(hooks.onReject).not.toHaveBeenCalled();
  });

  it('scolds the same repeat once the grace has passed', () => {
    const { decor } = scene();
    decor.offerItem('tree', FROM);
    decor.update(2.1);
    expect(decor.offerItem('tree', FROM)).toBe('rejected');
  });

  it('keeps extending the grace while the pose is held', () => {
    const { decor } = scene();
    decor.offerItem('tree', FROM);
    decor.update(1.5);
    decor.offerItem('tree', FROM); // ignored, extends
    decor.update(1.5);
    expect(decor.offerItem('tree', FROM)).toBe('ignored');
  });
});

describe('DecorScene: complete and reset', () => {
  it('celebrates once when the last spot fills, then rejects everything', () => {
    const { decor, hooks } = scene();
    for (const kind of ALL) {
      decor.offerItem(kind, FROM);
      decor.update(2.1);
    }
    expect(decor.phase).toBe('complete');
    expect(hooks.onComplete).toHaveBeenCalledTimes(1);
    expect(decor.nextSpot).toBeNull();
    expect(decor.offerItem('tree', FROM)).toBe('rejected');
    expect(hooks.onReject).toHaveBeenLastCalledWith({ item: 'tree', from: FROM, reason: 'complete' });
  });

  it('still ignores the held pose that finished the yard', () => {
    const { decor, hooks } = scene();
    for (const kind of ALL.slice(0, -1)) {
      decor.offerItem(kind, FROM);
      decor.update(2.1);
    }
    decor.offerItem('gift', FROM); // completes the yard
    decor.update(1.4);
    expect(decor.offerItem('gift', FROM)).toBe('ignored');
    expect(hooks.onReject).not.toHaveBeenCalled();
    decor.update(2.1);
    expect(decor.offerItem('gift', FROM)).toBe('rejected'); // a fresh offer later is a wrong guess again
  });

  it('reset empties the yard and starts building again', () => {
    const { decor, hooks } = scene();
    for (const kind of ALL) {
      decor.offerItem(kind, FROM);
      decor.update(2.1);
    }
    decor.reset();
    expect(decor.phase).toBe('building');
    expect(hooks.onReset).toHaveBeenCalledTimes(1);
    expect(decor.nextSpot?.id).toBe('tree');
    expect(decor.offerItem('tree', FROM)).toBe('placed'); // no stale grace after a reset
  });
});
