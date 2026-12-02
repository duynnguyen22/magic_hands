import { DECOR } from '../config.js';
import { DecorSession } from './DecorSession.js';
import { DECOR_SPOTS } from './decorLayout.js';

/**
 * @typedef {'building' | 'complete'} DecorPhase
 * @typedef {'full' | 'base' | 'complete'} RejectReason
 *   full: every spot of that kind is taken; base: the spot it stands on is still empty;
 *   complete: the yard is finished.
 * @typedef {{
 *   onPlace?: (e: { spot: import('./decorLayout.js').DecorSpot, item: string, from: unknown }) => void,
 *   onReject?: (e: { item: string, from: unknown, reason: RejectReason }) => void,
 *   onComplete?: () => void,
 *   onReset?: () => void,
 * }} DecorHooks
 */

/**
 * Free play's yard: items go to their own spots until the scene is complete, then it
 * stays until reset. Pure phase machine: no three.js, no DOM.
 */
export class DecorScene {
  #hooks;
  #timing;
  #session;
  #phase = 'building';
  #clockS = 0; // advanced only by update(dt)
  /** @type {Map<string, number>} item kind → #clockS when it was last placed */
  #placedAtS = new Map();

  /**
   * @param {{ hooks?: DecorHooks, spots?: ReadonlyArray<import('./decorLayout.js').DecorSpot>,
   *   timing?: Pick<typeof DECOR, 'REPLACE_GRACE_S'> }} [opts]
   */
  constructor({ hooks = {}, spots = DECOR_SPOTS, timing = DECOR } = {}) {
    this.#hooks = hooks;
    this.#timing = timing;
    this.#session = new DecorSession(spots);
  }

  /** @returns {DecorPhase} */
  get phase() { return this.#phase; }
  /** The spot the hint should point at, or null when the yard is complete. */
  get nextSpot() { return this.#session.nextSpot; }
  get filledIds() { return this.#session.filledIds; }

  /**
   * Tries to put an item in the yard. A held pose repeating within REPLACE_GRACE_S of its
   * placement is ignored without scolding (it is not a wrong guess).
   * @param {string} item catalog key
   * @param {unknown} from opaque origin (the world point it flies from), passed through to hooks
   * @returns {'placed' | 'rejected' | 'ignored'}
   */
  offerItem(item, from) {
    // Checked before anything else: the pose that just finished the yard is still being held.
    if (this.#wasJustPlaced(item)) {
      this.#placedAtS.set(item, this.#clockS); // each repeat extends the grace, however long the pose is held
      return 'ignored';
    }
    if (this.#phase === 'complete') return this.#reject(item, from, 'complete');
    const spot = this.#session.place(item);
    if (!spot) return this.#reject(item, from, this.#session.hasBase(item) ? 'full' : 'base');
    this.#placedAtS.set(item, this.#clockS);
    this.#hooks.onPlace?.({ spot, item, from });
    if (this.#session.isComplete) {
      this.#phase = 'complete';
      this.#hooks.onComplete?.();
    }
    return 'placed';
  }

  /** Advances the held-pose grace clock. @param {number} dt seconds */
  update(dt) {
    this.#clockS += dt;
  }

  /** Empties the yard and starts building again. */
  reset() {
    this.#session.reset();
    this.#placedAtS.clear();
    this.#phase = 'building';
    this.#hooks.onReset?.();
  }

  #reject(item, from, reason) {
    this.#hooks.onReject?.({ item, from, reason });
    return 'rejected';
  }

  #wasJustPlaced(item) {
    const at = this.#placedAtS.get(item);
    return at !== undefined && this.#clockS - at < this.#timing.REPLACE_GRACE_S;
  }
}
