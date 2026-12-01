/** Duration the white shutter flash stays up, in ms (matches the CSS fade). */
const FLASH_MS = 150;

/** Big centred "3-2-1" number plus the white shutter flash (styling in card-preview.css). */
export class Countdown {
  #number;
  #flash;
  #flashTimer = 0;

  /**
   * @param {{ number: HTMLElement, flash: HTMLElement }} els
   */
  constructor({ number, flash }) {
    this.#number = number;
    this.#flash = flash;
  }

  /**
   * Shows a number or word with a pop-in animation.
   * @param {number | string} n
   */
  show(n) {
    const el = this.#number;
    el.hidden = false;
    el.textContent = String(n);
    el.classList.remove('pop');
    void el.offsetWidth; // force reflow so the CSS animation restarts
    el.classList.add('pop');
  }

  /** Full-screen white flash that fades out on its own. */
  flash() {
    const el = this.#flash;
    clearTimeout(this.#flashTimer);
    el.hidden = false;
    el.classList.remove('go');
    void el.offsetWidth;
    el.classList.add('go');
    this.#flashTimer = setTimeout(() => {
      el.hidden = true;
      el.classList.remove('go');
    }, FLASH_MS);
  }

  /** Hides the number (the flash ends by itself). */
  hide() {
    this.#number.hidden = true;
    this.#number.classList.remove('pop');
  }
}
