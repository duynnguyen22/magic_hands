import { GESTURE, HEART } from '../config.js';
import { BLIZZARD_GESTURE, GESTURE_MAP } from './gestureMap.js';
import { heartCenter, isHandHeart } from './heartDetector.js';
import { LM } from './landmarks.js';

const LABEL_NO_HAND = 'Show me a hand ✋';
const LABEL_UNKNOWN = '🖐 …';
const LABEL_HEART = '🫶 Hand heart → 💖';
const LABEL_BLIZZARD = '❄️';

/**
 * Turns per-frame hand data into app actions, deciding when a gesture has been
 * held long enough, when to repeat, and when two hands mean something special
 * (blizzard, heart).
 *
 * Pure logic: no DOM, no three.js, no MediaPipe, and time is passed in, so it
 * is fully unit-testable. Collaborators are injected with sensible defaults.
 */
export class GestureInterpreter {
  /** @type {Map<string, { gesture: string, since: number, lastFire: number, fired: boolean }>} */
  #hands = new Map();
  #heart = { since: null, lastSeen: -Infinity, lastFire: -Infinity, at: null };
  #lastBlizzard = -Infinity;
  #map;
  #timing;
  #heartOpts;
  #detectHeart;

  constructor({ gestureMap = GESTURE_MAP, timing = GESTURE, heart = HEART, detectHeart = isHandHeart } = {}) {
    this.#map = gestureMap;
    this.#timing = timing;
    this.#heartOpts = heart;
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
    const names = frame.hands.map((hand) => this.#gestureName(hand));

    const twoPalms = names.filter((n) => n === BLIZZARD_GESTURE).length >= 2;
    if (twoPalms && now - this.#lastBlizzard > this.#timing.BLIZZARD_COOLDOWN_MS) {
      this.#lastBlizzard = now;
      actions.push({ type: 'blizzard' });
    }

    const heart = this.#updateHeart(frame, now, actions);
    const labels = heart.active ? [LABEL_HEART] : [];
    const cursors = [];
    const seen = new Set();

    frame.hands.forEach((hand, i) => {
      const name = names[i];
      const at = { x: hand.landmarks[LM.MIDDLE_MCP].x, y: hand.landmarks[LM.MIDDLE_MCP].y };
      const cursor = { at, progress: 0 };
      cursors.push(cursor);
      seen.add(hand.key);
      const state = this.#stateFor(hand.key, name, now);

      // While a heart is being made, single-hand gestures are ignored
      if (heart.active) {
        cursor.progress = heart.progress;
        return;
      }

      const entry = this.#map[name];
      if (!entry) {
        labels.push(LABEL_UNKNOWN);
        return;
      }

      const isBlizzardPalm = twoPalms && name === BLIZZARD_GESTURE;
      labels.push(`${entry.emoji} ${name.replace('_', ' ')} ${Math.round(hand.score * 100)}% → ${isBlizzardPalm ? LABEL_BLIZZARD : entry.result}`);

      const held = now - state.since;
      cursor.progress = Math.min(1, held / this.#timing.HOLD_MS);
      if (isBlizzardPalm) return;

      const ready = state.fired ? now - state.lastFire >= this.#timing.REPEAT_MS : held >= this.#timing.HOLD_MS;
      if (ready) {
        state.fired = true;
        state.lastFire = now;
        actions.push({ ...entry.action, at });
      }
    });

    for (const key of [...this.#hands.keys()]) if (!seen.has(key)) this.#hands.delete(key);

    return { actions, cursors, label: labels.length ? labels.join('  ·  ') : LABEL_NO_HAND };
  }

  #gestureName(hand) {
    return hand.score >= this.#timing.MIN_SCORE ? hand.gesture : 'None';
  }

  /** Tracks how long each hand has shown its current gesture. */
  #stateFor(key, name, now) {
    let state = this.#hands.get(key);
    if (!state) {
      state = { gesture: 'None', since: now, lastFire: -Infinity, fired: false };
      this.#hands.set(key, state);
    }
    if (state.gesture !== name) {
      state.gesture = name;
      state.since = now;
      state.fired = false;
    }
    return state;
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
