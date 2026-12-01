/** Body class that tucks the free-play HUD away while a card is open (rules in card-mode.css). */
const CARD_MODE_CLASS = 'card-mode';

/**
 * The HUD bits that change with Card Mode: the make/exit card button, the
 * Hide me toggle and the page-level `card-mode` class. Reports clicks only.
 */
export class CardHud {
  #body;
  #cardButton;
  #hideMeButton;
  #labels;

  /**
   * @param {{ body: HTMLElement, cardButton: HTMLButtonElement, hideMeButton: HTMLButtonElement,
   *   labels: { make: string, exit: string } }} els
   */
  constructor({ body, cardButton, hideMeButton, labels }) {
    this.#body = body;
    this.#cardButton = cardButton;
    this.#hideMeButton = hideMeButton;
    this.#labels = labels;
  }

  /**
   * @param {boolean} active Card Mode is on
   * @param {boolean} hideMe the camera image is hidden
   */
  setActive(active, hideMe) {
    this.#body.classList.toggle(CARD_MODE_CLASS, active);
    this.#cardButton.textContent = active ? this.#labels.exit : this.#labels.make;
    this.#hideMeButton.hidden = !active;
    this.#hideMeButton.setAttribute('aria-pressed', String(active && hideMe));
  }

  /** @param {() => void} fn */
  onCardButton(fn) {
    this.#cardButton.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onHideMe(fn) {
    this.#hideMeButton.addEventListener('click', fn);
  }
}
