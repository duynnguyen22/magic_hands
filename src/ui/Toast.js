/** Big animated message in the middle of the screen (styling in style.css #toast). */
export class Toast {
  #el;

  /** @param {HTMLElement} el */
  constructor(el) {
    this.#el = el;
  }

  /** @param {string} text */
  show(text) {
    this.#el.textContent = text;
    this.#el.classList.remove('show');
    void this.#el.offsetWidth; // force reflow so the CSS animation restarts
    this.#el.classList.add('show');
  }
}
