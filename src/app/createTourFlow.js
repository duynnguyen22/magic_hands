import { EVENTS } from '../config.js';
import { hasToured, markToured } from './tourFlag.js';
import { tourSteps } from './tourSteps.js';
/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};
/**
 * The newbie screen tour's wiring: shown once per browser when free play begins, replayed by the ❓ button
 * (through a `tourStart` Action, so a mode that is on can refuse it) or the `?` key. Closing it any way
 * sets the flag and counts `tour_finished`.
 *
 * @param {object} deps
 * @param {Pick<import('../ui/Tour.js').Tour, 'isOpen' | 'start'>} deps.tour  built with `onClose: (r) => flow.onClose(r)`
 * @param {Pick<HTMLElement, 'addEventListener'>} deps.button  the ❓ HUD button
 * @param {(action: import('../types.js').Action) => void} deps.dispatch
 * @param {() => boolean} deps.isKeyboardOnly  keyboard play gets the key names instead of the gestures
 * @param {() => boolean} [deps.canStart]  false while the page can't show it: start screen, phone gate, layout picker
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]
 * @param {{ isSet(): boolean, set(): void }} [deps.flag]
 * @param {typeof tourSteps} [deps.steps]
 * @returns {{ onFreePlay(): void, start(): void, onClose(result: import('../ui/Tour.js').TourClose): void,
 *   readonly isOpen: boolean }}
 */
export function createTourFlow({
  tour, button, dispatch, isKeyboardOnly, canStart = () => true, track = NO_TRACK,
  flag = { isSet: hasToured, set: markToured }, steps = tourSteps,
}) {
  button.addEventListener('click', () => dispatch({ type: 'tourStart' }));
  const start = () => {
    if (canStart()) tour.start(steps({ keyboardOnly: isKeyboardOnly() }));
  };
  return {
    /** Free play just began (plain Start or keyboard-only): first visit gets the tour. */
    onFreePlay() {
      if (!flag.isSet()) start();
    },
    start,
    /** The tour closed (Done, Esc, ✕ or a click outside). @param {import('../ui/Tour.js').TourClose} result */
    onClose({ step, completed }) {
      flag.set();
      track(EVENTS.TOUR_FINISHED, { step, completed });
    },
    get isOpen() { return tour.isOpen; },
  };
}
