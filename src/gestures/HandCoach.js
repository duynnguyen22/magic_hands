import { COACH } from '../config.js';

/**
 * @typedef {'showHand' | 'tryGesture' | 'tooDark'} CoachHint
 * @typedef {{ hands: number, fired: boolean, isDark: boolean }} CoachSample
 *   `hands`: hands in the latest frame; `fired`: a gesture became an Action; `isDark`: the room is too dark
 */

/**
 * "Show me your hand" coaching for a first-time player: decides which hint (if any) to show until
 * the first gesture works, then goes quiet for good. Pure: the caller passes the time.
 */
export class HandCoach {
  #timing;
  #startedAt = null;
  #lastHandAt = null;
  #firstHandAt = null;
  #isDone = false;

  /** @param {{ timing?: typeof COACH }} [opts] */
  constructor({ timing = COACH } = {}) {
    this.#timing = timing;
  }

  /** True once a gesture has fired: no more hints. */
  get isDone() { return this.#isDone; }

  /**
   * @param {CoachSample} sample
   * @param {number} now ms
   * @returns {CoachHint | null}
   */
  update({ hands, fired, isDark }, now) {
    if (fired) this.#isDone = true;
    if (this.#isDone) return null;
    this.#startedAt ??= now;
    if (hands > 0) {
      this.#firstHandAt ??= now;
      this.#lastHandAt = now;
    }
    const t = this.#timing;
    if (isDark && now - this.#startedAt >= t.DARK_AFTER_MS) return 'tooDark';
    if (now - (this.#lastHandAt ?? this.#startedAt) >= t.NO_HAND_MS) return 'showHand';
    if (this.#firstHandAt !== null && now - this.#firstHandAt >= t.NO_GESTURE_MS) return 'tryGesture';
    return null;
  }
}
