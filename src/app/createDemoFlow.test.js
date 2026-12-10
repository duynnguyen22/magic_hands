import { describe, expect, it, vi } from 'vitest';
import { createDemoFlow } from './createDemoFlow.js';

const A = { type: 'spawn', item: 'tree', at: { x: 0.5, y: 0.2 } };
const B = { type: 'melt' };

function setup() {
  const demo = { update: vi.fn(() => [A, B]), reset: vi.fn() };
  const dispatch = vi.fn();
  const decor = { reset: vi.fn() };
  const items = { meltAll: vi.fn() };
  return { demo, dispatch, decor, items, flow: createDemoFlow({ demo, dispatch, decor, items }) };
}

describe('createDemoFlow', () => {
  it('does nothing before start()', () => {
    const { demo, dispatch, flow } = setup();
    flow.update(0.05);
    expect(flow.isRunning).toBe(false);
    expect(demo.update).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('after start(), dispatches the demo actions in order', () => {
    const { demo, dispatch, flow } = setup();
    flow.start();
    expect(demo.reset).toHaveBeenCalledTimes(1);
    flow.update(0.05);
    expect(flow.isRunning).toBe(true);
    expect(demo.update).toHaveBeenCalledWith(0.05);
    expect(dispatch.mock.calls.map(([action]) => action)).toEqual([A, B]);
  });

  it('stop() after start() melts and resets the yard once and stops dispatching', () => {
    const { demo, dispatch, decor, items, flow } = setup();
    flow.start();
    flow.stop();
    expect(flow.isRunning).toBe(false);
    expect(items.meltAll).toHaveBeenCalledTimes(1);
    expect(decor.reset).toHaveBeenCalledTimes(1);
    flow.update(0.05);
    expect(dispatch).not.toHaveBeenCalled();
    expect(demo.update).not.toHaveBeenCalled();
  });

  it('stop() without a start (a laptop) melts and resets nothing', () => {
    const { decor, items, flow } = setup();
    flow.stop();
    expect(items.meltAll).not.toHaveBeenCalled();
    expect(decor.reset).not.toHaveBeenCalled();
  });

  it('start() after stop() runs again from the top', () => {
    const { demo, dispatch, flow } = setup();
    flow.start();
    flow.stop();
    const resets = demo.reset.mock.calls.length;
    flow.start();
    expect(demo.reset).toHaveBeenCalledTimes(resets + 1);
    flow.update(0.05);
    expect(dispatch).toHaveBeenCalledTimes(2);
  });
});
