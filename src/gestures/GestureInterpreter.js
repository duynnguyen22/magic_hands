import { GESTURE, HEART, WIPE } from '../config.js';
import { GESTURE_MAP, WIPE_GESTURES } from './gestureMap.js';
import { heartCenter, isHandHeart } from './heartDetector.js';
import { LM } from './landmarks.js';
import { WipeTracker } from './WipeTracker.js';

const LABEL_NO_HAND = 'Show me a hand ✋';
const LABEL_UNKNOWN = '🖐 …';
const LABEL_HEART = '🫶 Hand heart → 💖';
const LABEL_WIPE = '👋 Wipe → ❄️';

/**
 * Turns per-frame hand data into app actions, deciding when a gesture has been
 * held long enough, when to repeat, when a palm is wiping (blizzard), and when
 * two hands make a heart.
 *
 * Pure logic: no DOM, no three.js, no MediaPipe, and time is passed in, so it
 * is fully unit-testable. Collaborators are injected with sensible defaults.
 */
export class GestureInterpreter {
  /** @type {Map<string, { gesture: string, since: number, lastFire: number, fired: boolean, wipe: WipeTracker }>} */
  #hands = new Map();
  #heart = { since: null, lastSeen: -Infinity, lastFire: -Infinity, at: null };
  #lastBlizzard = -Infinity;
  #map;
  #timing;
  #heartOpts;
  #wipeOpts;
  #detectHeart;

  constructor({ gestureMap = GESTURE_MAP, timing = GESTURE, heart = HEART, wipe = WIPE, detectHeart = isHandHeart } = {}) {
    this.#map = gestureMap;
    this.#timing = timing;
    this.#heartOpts = heart;
    this.#wipeOpts = wipe;
    this.#detectHeart = detectHeart;
  }

  /**
   * @param {import('../types.js').HandFrame} frame
   * @param {number} now  ms
   * @returns {{
   *   actions: import('../types.js').Action[],
   *   cursors: { at: import('../types.js').NormPoint, progress: number }[],
   *   label: string,
   * }}
   */
  update(frame, now) {
    /** @type {import('../types.js').Action[]} */
    const actions = [];
    const heart = this.#updateHeart(frame, now, actions);
    const labels = heart.active ? [LABEL_HEART] : [];
    const cursors = [];
    const seen = new Set();

    for (const hand of frame.hands) {
      seen.add(hand.key);
      const { cursor, label } = this.#updateHand(hand, heart, now, actions);
      cursors.push(cursor);
      if (label) labels.push(label);
    }

    for (const key of [...this.#hands.keys()]) if (!seen.has(key)) this.#hands.delete(key);

    return { actions, cursors, label: labels.length ? labels.join('  ·  ') : LABEL_NO_HAND };
  }

  /** One hand's wipe, hold and repeat. Returns its cursor and label (null while a heart takes over). */
  #updateHand(hand, heart, now, actions) {
    const name = this.#gestureName(hand);
    const at = { x: hand.landmarks[LM.MIDDLE_MCP].x, y: hand.landmarks[LM.MIDDLE_MCP].y };
    const cursor = { at, progress: 0 };
    const state = this.#stateFor(hand.key, name, now);
    const wipe = state.wipe.update(at.x, WIPE_GESTURES.includes(name), now);

    // While a heart is being made, single-hand gestures are ignored
    if (heart.active) {
      cursor.progress = heart.progress;
      return { cursor, label: null };
    }

    if (wipe !== 'none') {
      // A sweeping palm isn't holding still, so it must not grow a tree mid-wipe.
      this.#restartHold(state, now);
      if (wipe === 'wiped') this.#fireBlizzard(now, actions);
      return { cursor, label: LABEL_WIPE };
    }

    const entry = this.#map[name];
    if (!entry) return { cursor, label: LABEL_UNKNOWN };

    const held = now - state.since;
    cursor.progress = Math.min(1, held / this.#timing.HOLD_MS);
    const ready = state.fired ? now - state.lastFire >= this.#timing.REPEAT_MS : held >= this.#timing.HOLD_MS;
    if (ready) {
      state.fired = true;
      state.lastFire = now;
      actions.push({ ...entry.action, at });
    }
    return { cursor, label: `${entry.emoji} ${name.replace('_', ' ')} ${Math.round(hand.score * 100)}% → ${entry.result}` };
  }

  #fireBlizzard(now, actions) {
    if (now - this.#lastBlizzard <= this.#timing.BLIZZARD_COOLDOWN_MS) return;
    this.#lastBlizzard = now;
    actions.push({ type: 'blizzard' });
  }

  #gestureName(hand) {
    return hand.score >= this.#timing.MIN_SCORE ? hand.gesture : 'None';
  }

  /** Tracks how long each hand has shown its current gesture. */
  #stateFor(key, name, now) {
    let state = this.#hands.get(key);
    if (!state) {
      state = { gesture: 'None', since: now, lastFire: -Infinity, fired: false, wipe: new WipeTracker(this.#wipeOpts) };
      this.#hands.set(key, state);
    }
    if (state.gesture !== name) {
      state.gesture = name;
      this.#restartHold(state, now);
    }
    return state;
  }

  #restartHold(state, now) {
    state.since = now;
    state.fired = false;
  }

  /** Heart detection with a grace period so tracking flickers don't break it. */
  #updateHeart({ hands, aspect }, now, actions) {
    const h = this.#heart;
    const opts = this.#heartOpts;

    if (hands.length === 2 && this.#detectHeart(hands[0].landmarks, hands[1].landmarks, aspect, opts)) {
      h.lastSeen = now;
      h.at = heartCenter(hands[0].landmarks, hands[1].landmarks);
      h.since ??= now;
    }

    const active = h.since !== null && now - h.lastSeen < opts.GRACE_MS;
    if (!active) {
      h.since = null;
      return { active: false, progress: 0 };
    }

    const held = now - h.since;
    if (held >= opts.HOLD_MS && now - h.lastFire >= opts.REPEAT_MS) {
      h.lastFire = now;
      actions.push({ type: 'hearts', at: { ...h.at } });
    }
    return { active: true, progress: Math.min(1, held / opts.HOLD_MS) };
  }
}
