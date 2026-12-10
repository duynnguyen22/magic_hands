import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { createTourFlow } from './createTourFlow.js';
/** Fakes: a tour that records starts, a memory flag, a button that keeps its click handler. */
function setup({ toured = false, keyboardOnly = false, canStart } = {}) {
  const tour = { isOpen: false, start: vi.fn(() => { tour.isOpen = true; }) };
  let set = toured;
  const flag = { isSet: vi.fn(() => set), set: vi.fn(() => { set = true; }) };
  const button = { addEventListener: vi.fn((type, fn) => { button.click = fn; }) };
  const dispatch = vi.fn();
  const track = vi.fn();
  const steps = vi.fn(() => [{ element: '#legend', title: 't', text: 'x' }]);
  const flow = createTourFlow({ tour, flag, button, dispatch, track, steps, isKeyboardOnly: () => keyboardOnly, canStart });
  return { tour, flag, button, dispatch, track, steps, flow };
}
describe('createTourFlow', () => {
  it('starts the tour on free play when this browser has not toured', () => {
    const { flow, tour } = setup();
    flow.onFreePlay();
    expect(tour.start).toHaveBeenCalledTimes(1);
    expect(flow.isOpen).toBe(true);
  });
  it('does not start when the flag is set', () => {
    const { flow, tour } = setup({ toured: true });
    flow.onFreePlay();
    expect(tour.start).not.toHaveBeenCalled();
  });
  it('onClose sets the flag and sends tour_finished { step, completed }', () => {
    const { flow, flag, track } = setup();
    flow.onFreePlay();
    flow.onClose({ step: 0, completed: false });
    expect(flag.set).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(EVENTS.TOUR_FINISHED, { step: 0, completed: false });
    flow.start();
    flow.onClose({ step: 4, completed: true });
    expect(track).toHaveBeenLastCalledWith(EVENTS.TOUR_FINISHED, { step: 4, completed: true });
  });
  it('the ❓ button dispatches tourStart', () => {
    const { button, dispatch, tour } = setup();
    button.click();
    expect(dispatch).toHaveBeenCalledWith({ type: 'tourStart' });
    expect(tour.start).not.toHaveBeenCalled(); // the action handler decides whether a tour may start
  });
  it('refuses to start while the page is not ready for it (start screen, phone gate, layout picker)', () => {
    let ready = false;
    const { flow, tour, flag } = setup({ canStart: () => ready });
    flow.start();
    flow.onFreePlay();
    expect(tour.start).not.toHaveBeenCalled();
    expect(flag.set).not.toHaveBeenCalled();
    ready = true;
    flow.start();
    expect(tour.start).toHaveBeenCalledTimes(1);
  });
  it('keyboard play gets the keyboard steps', () => {
    const { flow, steps, tour } = setup({ keyboardOnly: true });
    flow.start();
    expect(steps).toHaveBeenCalledWith({ keyboardOnly: true });
    expect(tour.start).toHaveBeenCalledWith(steps.mock.results[0].value);
  });
});
