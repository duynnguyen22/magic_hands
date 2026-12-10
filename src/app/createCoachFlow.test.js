import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { MESSAGES } from './messages.js';
import { createCoachFlow } from './createCoachFlow.js';

const LIGHT = { DARK_BELOW: 50, LIGHT_ABOVE: 65 };

/** A coach that returns the scripted hints in order, and fakes around it. */
function setup({ hints = [], luma = 100, tracker = {}, isPaused } = {}) {
  const queue = [...hints];
  const coach = { update: vi.fn(() => (queue.length ? queue.shift() : null)) };
  const deps = {
    coach, hint: { show: vi.fn(), hide: vi.fn() }, lightMeter: { read: vi.fn(() => luma) },
    getTracker: () => tracker, track: vi.fn(), light: LIGHT, isPaused,
  };
  return { deps, flow: createCoachFlow(deps) };
}

describe('createCoachFlow', () => {
  it('feeds the coach nothing while paused (the newbie tour is open), then carries on', () => {
    let paused = true;
    const { deps, flow } = setup({ hints: ['showHand'], isPaused: () => paused });
    flow.update(1000, { hands: 1, fired: false });
    expect(deps.coach.update).not.toHaveBeenCalled();
    expect(deps.hint.show).not.toHaveBeenCalled();
    paused = false;
    flow.update(2000, { hands: 1, fired: false });
    expect(deps.coach.update).toHaveBeenCalledWith({ hands: 1, fired: false, isDark: false }, 2000);
  });
  it('stays off until the hand model is loaded', () => {
    const { deps, flow } = setup({ tracker: null });
    flow.update(1000, { hands: 1, fired: false });
    expect(deps.coach.update).not.toHaveBeenCalled();
  });

  it('feeds the coach the hands, the gesture and the room light', () => {
    const { deps, flow } = setup({ luma: 30 });
    flow.update(1000, { hands: 2, fired: true });
    expect(deps.coach.update).toHaveBeenCalledWith({ hands: 2, fired: true, isDark: true }, 1000);
  });

  it('remembers the last hand count on frames the tracker skipped', () => {
    const { deps, flow } = setup();
    flow.update(1000, { hands: 1, fired: false });
    flow.update(1016, null);
    expect(deps.coach.update).toHaveBeenLastCalledWith({ hands: 1, fired: false, isDark: false }, 1016);
  });

  it('shows each hint once it changes, hides it when the coach is quiet', () => {
    const { deps, flow } = setup({ hints: ['showHand', 'showHand', null] });
    flow.update(1, null);
    flow.update(2, null);
    flow.update(3, null);
    expect(deps.hint.show).toHaveBeenCalledTimes(1);
    expect(deps.hint.show).toHaveBeenCalledWith(MESSAGES.coach.showHand);
    expect(deps.hint.hide).toHaveBeenCalledTimes(1);
  });

  it('counts each kind of hint once', () => {
    const { deps, flow } = setup({ hints: ['showHand', null, 'showHand', 'tooDark'] });
    for (let now = 1; now <= 4; now++) flow.update(now, null);
    expect(deps.track.mock.calls).toEqual([
      [EVENTS.COACH_SHOWN, { hint: 'showHand' }],
      [EVENTS.COACH_SHOWN, { hint: 'tooDark' }],
    ]);
  });
});
