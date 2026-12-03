/**
 * A glowing ring + gesture emoji over "the next spot" (card or yard), plus a key badge
 * for keyboard players. Purely visual; the caller positions it every frame.
 */
export class SpotHint {
  #el;
  #label = '';

  /** @param {HTMLElement} el an element styled as `.spot-hint` */
  constructor(el) {
    this.#el = el;
  }

  /**
   * @param {{x:number,y:number} | null} screenPoint CSS px; null hides the hint
   * @param {string} [emoji]
   * @param {string} [key] the key that fills the spot; empty shows no badge
   */
  set(screenPoint, emoji = '', key = '') {
    if (!screenPoint) {
      this.#el.hidden = true;
      return;
    }
    this.#setLabel(emoji, key);
    this.#el.style.left = `${screenPoint.x}px`;
    this.#el.style.top = `${screenPoint.y}px`;
    this.#el.hidden = false;
  }

  /** Called every frame, so the DOM is only touched when the label actually changes. */
  #setLabel(emoji, key) {
    const label = `${emoji}|${key}`;
    if (label === this.#label) return;
    this.#label = label;
    this.#el.textContent = emoji;
    if (!key) return;
    const badge = this.#el.ownerDocument.createElement('kbd');
    badge.className = 'hint-key';
    badge.textContent = key;
    this.#el.append(badge);
  }
}
