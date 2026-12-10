/** The start overlay: start, make-a-card, Gesture Rush, Daily challenge, Gesture Race and keyboard buttons, and a status line. */
export class StartScreen {
  #root;
  #startButton;
  #cardButton;
  #gameButton;
  #dailyButton;
  #raceButton;
  #keyboardButton;
  #status;
  #challenge;

  /**
   * @param {{ root: HTMLElement, startButton: HTMLButtonElement, cardButton: HTMLButtonElement,
   *   gameButton: HTMLButtonElement, dailyButton?: HTMLButtonElement, raceButton: HTMLButtonElement,
   *   keyboardButton: HTMLButtonElement, status: HTMLElement, challenge: HTMLElement }} els
   *   `challenge`: the friend's-score banner, hidden until shown
   */
  constructor({ root, startButton, cardButton, gameButton, dailyButton, raceButton, keyboardButton, status, challenge }) {
    this.#root = root;
    this.#startButton = startButton;
    this.#cardButton = cardButton;
    this.#gameButton = gameButton;
    this.#dailyButton = dailyButton;
    this.#raceButton = raceButton;
    this.#keyboardButton = keyboardButton;
    this.#status = status;
    this.#challenge = challenge;
  }

  /** Shows a friend's challenge and makes Gesture Rush the main button. @param {string} text */
  showChallenge(text) {
    this.#challenge.textContent = text;
    this.#challenge.hidden = false;
    this.#root.classList.add('challenged');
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

  /** @param {() => void} handler start the camera, then go straight to today's daily challenge */
  onStartDaily(handler) {
    this.#dailyButton?.addEventListener('click', handler);
  }

  /** @param {() => void} handler start the camera, then go straight to a two-player Gesture Race */
  onStartRace(handler) {
    this.#raceButton.addEventListener('click', handler);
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
    if (this.#dailyButton) this.#dailyButton.disabled = busy;
    this.#raceButton.disabled = busy;
  }

  hide() {
    this.#root.classList.add('hidden');
  }
}
