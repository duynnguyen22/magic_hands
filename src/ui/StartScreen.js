/** The start overlay: two buttons and a status line. */
export class StartScreen {
  #root;
  #startButton;
  #keyboardButton;
  #status;

  /**
   * @param {{ root: HTMLElement, startButton: HTMLButtonElement, keyboardButton: HTMLButtonElement, status: HTMLElement }} els
   */
  constructor({ root, startButton, keyboardButton, status }) {
    this.#root = root;
    this.#startButton = startButton;
    this.#keyboardButton = keyboardButton;
    this.#status = status;
  }

  /** @param {() => void} handler */
  onStart(handler) {
    this.#startButton.addEventListener('click', handler);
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
  }

  hide() {
    this.#root.classList.add('hidden');
  }
}
