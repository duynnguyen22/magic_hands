import { DECOR_SPOTS } from './decorLayout.js';

/**
 * Which spots of the yard are filled. A spot that stands on another (star on the tree,
 * hat on the snowman) only opens once its base is filled. Never mutates the layout.
 */
export class DecorSession {
  #spots;
  #filled = new Set();

  /** @param {ReadonlyArray<import('./decorLayout.js').DecorSpot>} [spots] */
  constructor(spots = DECOR_SPOTS) {
    this.#spots = spots;
  }

  /**
   * Fills the first open spot that wants this item.
   * @param {string} item catalog key
   * @returns {import('./decorLayout.js').DecorSpot | null} the spot, or null when none is open
   */
  place(item) {
    const spot = this.#spots.find((s) => s.item === item && this.#isOpen(s));
    if (!spot) return null;
    this.#filled.add(spot.id);
    return spot;
  }

  /**
   * False only when every free spot for this item is waiting on an empty base,
   * so the caller can say "place the base first" instead of "no spot".
   * @param {string} item catalog key
   */
  hasBase(item) {
    const waiting = this.#spots.filter((s) => s.item === item && !this.#filled.has(s.id));
    return waiting.length === 0 || waiting.some((s) => this.#isOpen(s));
  }

  /** First open spot in layout order (the hint), or null when complete. */
  get nextSpot() {
    return this.#spots.find((s) => this.#isOpen(s)) ?? null;
  }

  /** True once every spot is filled. */
  get isComplete() {
    return this.#filled.size === this.#spots.length;
  }

  /** Ids of filled spots, in layout order. */
  get filledIds() {
    return this.#spots.filter((s) => this.#filled.has(s.id)).map((s) => s.id);
  }

  /** Empties the yard. */
  reset() {
    this.#filled.clear();
  }

  /** Free, and its base (if any) is filled. */
  #isOpen(spot) {
    return !this.#filled.has(spot.id) && (!spot.base || this.#filled.has(spot.base));
  }
}
