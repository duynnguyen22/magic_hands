import { EVENTS, LIGHT } from '../config.js';
import { isDark } from '../input/lightLevel.js';
import { MESSAGES } from './messages.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};

/**
 * Coaching on the frame loop: once the hand model is loaded, feeds the coach the latest hand count,
 * whether a gesture fired and how bright the room is, and shows its hint. Counts each kind of hint once.
 *
 * @param {object} deps
 * @param {Pick<import('../gestures/HandCoach.js').HandCoach, 'update'>} deps.coach
 * @param {{ show: (text: string) => void, hide: () => void }} deps.hint
 * @param {{ read: (now: number) => number | null }} deps.lightMeter  latest room luma, null before the first sample
 * @param {() => unknown} deps.getTracker  null until the hand model is loaded
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]
 * @param {typeof LIGHT} [deps.light]
 * @param {() => boolean} [deps.isPaused]  true while the newbie tour is open: the coach isn't fed, so a first tour
 *   delays its clock (a replay after a hand was seen may still hint the moment it closes)
 * @returns {{ update: (now: number, frame: { hands: number, fired: boolean } | null) => void }}
 */
export function createCoachFlow({ coach, hint, lightMeter, getTracker, track = NO_TRACK, light = LIGHT, isPaused = () => false }) {
  let hands = 0;
  let wasDark = false;
  let shown = null;
  const counted = new Set();

  /** @param {import('../gestures/HandCoach.js').CoachHint | null} next */
  function show(next) {
    if (next === shown) return;
    shown = next;
    if (!next) {
      hint.hide();
      return;
    }
    hint.show(MESSAGES.coach[next]);
    if (!counted.has(next)) {
      counted.add(next);
      track(EVENTS.COACH_SHOWN, { hint: next });
    }
  }

  return {
    /** @param {number} now ms  @param {{ hands: number, fired: boolean } | null} frame  null: no new camera frame */
    update(now, frame) {
      if (!getTracker() || isPaused()) return;
      if (frame) hands = frame.hands;
      const luma = lightMeter.read(now);
      if (luma !== null) wasDark = isDark(luma, wasDark, light);
      show(coach.update({ hands, fired: Boolean(frame?.fired), isDark: wasDark }, now));
    },
  };
}
