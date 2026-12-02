import { WIPE } from '../config.js';

/**
 * 'none': no wipe going on; 'wiping': sweeps are being counted; 'wiped': the last sweep just landed.
 * @typedef {'none' | 'wiping' | 'wiped'} WipeState
 */

/**
 * Spots a wipe 👋 on one hand: an open palm swept side to side, STROKES sweeps in quick
 * succession, each at least MIN_STROKE of the image width. Turns are found with
 * MIN_STROKE as hysteresis, so tracking jitter never counts as a sweep, and the
 * time limit between sweeps keeps a slow drift from counting either.
 *
 * Pure logic: time is passed in. Keep one tracker per hand.
 */
export class WipeTracker {
  #opts;
  #dir = 0;          // -1 / +1 while a sweep is under way, 0 while waiting for the first one
  #pivot = null;     // x the first sweep is measured from
  #pivotAt = 0;      // ms
  #peak = 0;         // furthest x reached in the current direction
  #strokes = 0;
  #lastStrokeAt = 0; // ms

  /** @param {typeof WIPE} [opts] */
  constructor(opts = WIPE) {
    this.#opts = opts;
  }

  /**
   * @param {number} x  Palm x, normalized image space (0..1).
   * @param {boolean} isPalm  Whether the hand currently counts as an open palm.
   * @param {number} now  ms
   * @returns {WipeState}
   */
  update(x, isPalm, now) {
    if (!isPalm) return this.#restart(x, now);
    if (this.#dir === 0) return this.#awaitFirstStroke(x, now);
    if (now - this.#lastStrokeAt > this.#opts.STROKE_GAP_MS) return this.#restart(x, now);

    if ((x - this.#peak) * this.#dir > 0) {
      this.#peak = x;
    } else if ((this.#peak - x) * this.#dir >= this.#opts.MIN_STROKE) {
      this.#dir = -this.#dir;
      this.#peak = x;
      return this.#countStroke(x, now);
    }
    return 'wiping';
  }

  #awaitFirstStroke(x, now) {
    // A still or slowly drifting hand keeps moving the starting point along with it.
    if (this.#pivot === null || now - this.#pivotAt > this.#opts.STROKE_GAP_MS) return this.#restart(x, now);
    if (Math.abs(x - this.#pivot) < this.#opts.MIN_STROKE) return 'none';
    this.#dir = Math.sign(x - this.#pivot);
    this.#peak = x;
    return this.#countStroke(x, now);
  }

  #countStroke(x, now) {
    this.#strokes += 1;
    this.#lastStrokeAt = now;
    if (this.#strokes < this.#opts.STROKES) return 'wiping';
    this.#restart(x, now);
    return 'wiped';
  }

  /** @returns {'none'} */
  #restart(x, now) {
    this.#dir = 0;
    this.#strokes = 0;
    this.#pivot = x;
    this.#pivotAt = now;
    return 'none';
  }
}
