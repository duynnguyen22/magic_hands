/** Tracks which spots of a card template are filled. Never mutates the template. */
export class CardSession {
  #template;
  #filled = new Set();

  /** @param {import('./templates.js').CardTemplate} template */
  constructor(template) {
    this.#template = template;
  }

  /**
   * Fills the first empty spot that wants this item. A `last` spot stays locked
   * until every other spot is filled.
   * @param {string} item catalog key
   * @returns {import('./templates.js').Spot | null} the spot, or null if none is free
   */
  place(item) {
    const spot = this.#template.spots.find((s) => s.item === item && this.#isOpen(s));
    if (!spot) return null;
    this.#filled.add(spot.id);
    return spot;
  }

  /**
   * True when an empty `last` spot wants this item and another spot is still empty,
   * so the player should hear "not yet" rather than "no spot".
   * @param {string} item catalog key
   * @returns {boolean}
   */
  isWaiting(item) {
    return this.#template.spots.some(
      (s) => s.item === item && s.last === true && !this.#filled.has(s.id) && !this.#othersFilled(s),
    );
  }

  /** An empty spot a player may fill now: never a `last` spot while others are empty. */
  #isOpen(spot) {
    return !this.#filled.has(spot.id) && (spot.last !== true || this.#othersFilled(spot));
  }

  /** True when every spot except this one is filled. */
  #othersFilled(spot) {
    return this.#template.spots.every((s) => s === spot || this.#filled.has(s.id));
  }

  /** First empty spot in template order (the hint), or null when complete. */
  get nextSpot() {
    return this.#template.spots.find((s) => !this.#filled.has(s.id)) ?? null;
  }

  /** True once every spot is filled. */
  get isComplete() {
    return this.#filled.size === this.#template.spots.length;
  }

  /** Ids of filled spots, in template order. */
  get filledIds() {
    return this.#template.spots.filter((s) => this.#filled.has(s.id)).map((s) => s.id);
  }

  /** Empties the card. */
  reset() {
    this.#filled.clear();
  }
}
