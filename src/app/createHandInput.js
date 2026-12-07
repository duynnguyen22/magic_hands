import { EVENTS } from '../config.js';
import { splitByPlayer } from '../gestures/splitByPlayer.js';

/** Joins the two players' gesture labels on screen. */
const RACE_LABEL_SEPARATOR = '  ·  ';

/** Cursor slots per player: slot = player + PLAYERS * hand, so each player keeps their own colour. */
const RACE_PLAYERS = 2;
const RACE_SLOTS = 4;

/**
 * Lays each player's cursors out in the slots of that player's colour (holes stay undefined; HandCursors hides them).
 * @param {{ cursors: object[] }[]} results  one per player
 */
function raceCursorSlots(results) {
  const slots = new Array(RACE_SLOTS).fill(undefined);
  results.forEach((r, player) => r.cursors.forEach((c, hand) => {
    const slot = player + RACE_PLAYERS * hand;
    if (slot < RACE_SLOTS) slots[slot] = c;
  }));
  return slots;
}

/**
 * Camera frames → hand overlay, cursors, gesture label and Actions, once the hand model is loaded.
 * Also counts the first gesture that fires on this page: the funnel's "hand tracking works here".
 *
 * @param {object} deps
 * @param {HTMLVideoElement} deps.video
 * @param {import('../ui/HandOverlay.js').HandOverlay} deps.overlay
 * @param {import('../gestures/GestureInterpreter.js').GestureInterpreter} deps.interpreter
 * @param {import('../effects/HandCursors.js').HandCursors} deps.cursors
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {{ isActive: boolean }} deps.race  while it is on, each half of the frame is one player's
 * @param {import('../gestures/GestureInterpreter.js').GestureInterpreter[]} deps.interpreters  one per player (index = player); they read the frame halves in a race and an empty frame otherwise
 * @param {typeof splitByPlayer} [deps.split]  splits a frame into the two players' halves
 * @param {{ showsCursors: boolean, acceptsGestures: boolean }} deps.card
 * @param {{ isOpen: boolean }} deps.picker
 * @param {HTMLElement} deps.label  shows the gesture being read
 * @param {(action: import('../types.js').Action) => void} deps.dispatch
 * @param {Pick<import('../net/createEventLog.js').EventLog, 'once'>} deps.events
 * @param {() => import('../gestures/HandTracker.js').HandTracker | null} deps.getTracker
 * @returns {{ update: (now: number) => { hands: number, fired: boolean } | null,
 *   setDetectEvery: (frames: number) => void }}
 */
export function createHandInput(deps) {
  const { video, overlay, interpreter, cursors, stage, card, picker, label, dispatch, events } = deps;
  const { race, interpreters, split = splitByPlayer } = deps;
  /**
   * Single player: one interpreter. Race: one per half, actions tagged with the player.
   * The idle side(s) read an empty frame, so a hold left over from the other mode can't fire when it starts.
   */
  function readGestures(frame, now) {
    const empty = { hands: [], aspect: frame.aspect };
    if (!race.isActive) {
      interpreters.forEach((idle) => idle.update(empty, now));
      return interpreter.update(frame, now);
    }
    interpreter.update(empty, now);
    const results = split(frame).map((half, i) => interpreters[i].update(half, now));
    return {
      actions: results.flatMap((r, i) => r.actions.map((action) => ({ ...action, player: i }))),
      cursors: raceCursorSlots(results),
      label: results.map((r) => r.label).join(RACE_LABEL_SEPARATOR),
    };
  }
  let detectEvery = 1;
  let frameCount = 0;
  return {
    /** Slow laptops read the camera only every Nth frame (QUALITY.LEVELS). @param {number} frames */
    setDetectEvery(frames) {
      detectEvery = frames;
    },
    /**
     * Reads one camera frame. @param {number} now ms, the clock MediaPipe's video mode needs
     * @returns {{ hands: number, fired: boolean } | null} for the coach; null when there was no new frame
     */
    update(now) {
      frameCount += 1;
      if (frameCount % detectEvery !== 0) return null;
      const frame = deps.getTracker()?.detect(video, now);
      if (!frame) return null;
      overlay.draw(frame);
      const result = readGestures(frame, now);
      // From card complete until the preview closes, poses must not spawn anything or show up in the photo.
      const shownCursors = card.showsCursors ? result.cursors : [];
      cursors.set(shownCursors.map((c) => c && { position: stage.toWorld(c.at), progress: c.progress }));
      label.textContent = result.label;
      if (result.actions.length > 0) events.once(EVENTS.FIRST_GESTURE);
      // The layout picker is a dialog: poses made while reading it must not fill the card behind it.
      if (card.acceptsGestures && !picker.isOpen) result.actions.forEach((action) => dispatch(action));
      return { hands: frame.hands.length, fired: result.actions.length > 0 };
    },
  };
}
