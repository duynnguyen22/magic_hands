/**
 * Modal shown after the photo: the finished card, a name field and three buttons.
 * It only reports clicks; what they do is decided by the caller.
 */
export class CardPreview {
  #els;

  /**
   * @param {{ root: HTMLElement, image: HTMLImageElement, nameInput: HTMLInputElement,
   *   download: HTMLButtonElement, downloadStrip?: HTMLButtonElement,
   *   retake: HTMLButtonElement, newCard: HTMLButtonElement }} els
   */
  constructor(els) {
    this.#els = els;
  }

  /**
   * Opens the modal showing the exact composed card.
   * @param {HTMLCanvasElement} canvas the finished card
   * @param {string} name current name text
   */
  open(canvas, name) {
    this.showCard(canvas);
    this.#els.nameInput.value = name;
    this.#els.root.hidden = false;
  }

  /**
   * Swaps the shown card (e.g. after a name edit) without touching the name field.
   * @param {HTMLCanvasElement} canvas
   */
  showCard(canvas) {
    this.#els.image.src = canvas.toDataURL('image/png');
  }

  /** Hides the modal. */
  close() {
    this.#els.root.hidden = true;
    this.#els.image.removeAttribute('src');
  }

  /** Shows or hides the photobooth strip download button. @param {boolean} isAvailable */
  setStripAvailable(isAvailable) {
    if (this.#els.downloadStrip) this.#els.downloadStrip.hidden = !isAvailable;
  }

  /** @param {() => void} fn */
  onDownload(fn) {
    this.#els.download.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onDownloadStrip(fn) {
    this.#els.downloadStrip?.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onRetake(fn) {
    this.#els.retake.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onNewCard(fn) {
    this.#els.newCard.addEventListener('click', fn);
  }

  /** @param {(name: string) => void} fn fires on every keystroke */
  onNameChange(fn) {
    this.#els.nameInput.addEventListener('input', () => fn(this.#els.nameInput.value));
  }
}
