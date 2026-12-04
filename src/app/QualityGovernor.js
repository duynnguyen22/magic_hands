import { QUALITY } from '../config.js';

/**
 * Watches the frame time and steps the look down one level when the frame rate stays low, so slow
 * laptops (integrated GPUs) stay playable. Never steps back up: a look that flips back and forth is
 * worse than a slightly plainer one. Pure: the caller passes each frame's time.
 */
export class QualityGovernor {
  #quality;
  #level = 0;
  #emaS = null;    // smoothed frame time (s), null before the first frame
  #slowForS = 0;   // how long the smoothed rate has been under MIN_FPS

  /** @param {{ quality?: typeof QUALITY }} [opts] */
  constructor({ quality = QUALITY } = {}) {
    this.#quality = quality;
  }

  /** Current level: an index into QUALITY.LEVELS, 0 = the full look. */
  get level() { return this.#level; }

  /** Smoothed frames per second (0 before the first frame). */
  get fps() { return this.#emaS ? 1 / this.#emaS : 0; }

  /**
   * @param {number} dt  this frame's real duration (s), not the capped simulation step
   * @returns {number | null}  the new level when it just stepped down, else null
   */
  update(dt) {
    const q = this.#quality;
    if (!(dt > 0) || dt > q.MAX_SAMPLE_S) return null;
    this.#emaS = this.#emaS === null ? dt : this.#emaS + (dt - this.#emaS) * q.EMA_WEIGHT;
    if (this.fps >= q.MIN_FPS) {
      this.#slowForS = 0;
      return null;
    }
    this.#slowForS += dt;
    if (this.#slowForS < q.SLOW_HOLD_S || this.#level >= q.LEVELS.length - 1) return null;
    this.#level += 1;
    this.#slowForS = 0;
    return this.#level;
  }
}
