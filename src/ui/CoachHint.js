/** The coaching line at the bottom of the screen ("Hold one hand up…") until the first gesture works. */
export class CoachHint {
  #el;

  /** @param {HTMLElement} el */
  constructor(el) {
    this.#el = el;
  }

  /** @param {string} text */
  show(text) {
    this.#el.textContent = text;
    this.#el.hidden = false;
  }

  hide() {
    this.#el.hidden = true;
  }
}
