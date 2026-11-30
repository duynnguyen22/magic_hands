/** Tracks which spots of a card template are filled. Never mutates the template. */
export class CardSession {
  #template;
  #filled = new Set();

  /** @param {import('./templates.js').CardTemplate} template */
  constructor(template) {
    this.#template = template;
  }

  /**
   * Fills the first empty spot that wants this item.
   * @param {string} item catalog key
   * @returns {import('./templates.js').Spot | null} the spot, or null if none is free
   */
  place(item) {
    const spot = this.#template.spots.find((s) => s.item === item && !this.#filled.has(s.id));
    if (!spot) return null;
    this.#filled.add(spot.id);
    return spot;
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
