/** The start overlay: start, make-a-card and keyboard buttons, and a status line. */
export class StartScreen {
  #root;
  #startButton;
  #cardButton;
  #keyboardButton;
  #status;

  /**
   * @param {{ root: HTMLElement, startButton: HTMLButtonElement, cardButton: HTMLButtonElement,
   *   keyboardButton: HTMLButtonElement, status: HTMLElement }} els
   */
  constructor({ root, startButton, cardButton, keyboardButton, status }) {
    this.#root = root;
    this.#startButton = startButton;
    this.#cardButton = cardButton;
    this.#keyboardButton = keyboardButton;
    this.#status = status;
  }

  /** @param {() => void} handler */
  onStart(handler) {
    this.#startButton.addEventListener('click', handler);
  }

  /** @param {() => void} handler start the camera, then go straight to Card Mode */
  onStartCard(handler) {
    this.#cardButton.addEventListener('click', handler);
  }

  /** @param {() => void} handler */
  onKeyboardOnly(handler) {
    this.#keyboardButton.addEventListener('click', handler);
  }

  setStatus(text) {
    this.#status.textContent = text;
  }

  setBusy(busy) {
    this.#startButton.disabled = busy;
    this.#cardButton.disabled = busy;
  }

  hide() {
    this.#root.classList.add('hidden');
  }
}
