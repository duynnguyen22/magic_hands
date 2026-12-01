/** The start overlay: start, make-a-card, Gesture Rush and keyboard buttons, and a status line. */
export class StartScreen {
  #root;
  #startButton;
  #cardButton;
  #gameButton;
  #keyboardButton;
  #status;

  /**
   * @param {{ root: HTMLElement, startButton: HTMLButtonElement, cardButton: HTMLButtonElement,
   *   gameButton: HTMLButtonElement, keyboardButton: HTMLButtonElement, status: HTMLElement }} els
   */
  constructor({ root, startButton, cardButton, gameButton, keyboardButton, status }) {
    this.#root = root;
    this.#startButton = startButton;
    this.#cardButton = cardButton;
    this.#gameButton = gameButton;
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

  /** @param {() => void} handler start the camera, then go straight to a Gesture Rush round */
  onStartGame(handler) {
    this.#gameButton.addEventListener('click', handler);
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
    this.#gameButton.disabled = busy;
  }

  hide() {
    this.#root.classList.add('hidden');
  }
}
