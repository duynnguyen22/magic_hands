/**
 * The laptop-only screen phones and tablets see instead of the game: the challenge line, the link
 * with a copy button, an email-it-to-myself link, and "Try anyway".
 */
export class PhoneGate {
  #els;

  /**
   * @param {{ root: HTMLElement, line: HTMLElement, link: HTMLInputElement, copyButton: HTMLButtonElement,
   *   emailLink: HTMLAnchorElement, playAnywayButton: HTMLButtonElement }} els
   */
  constructor(els) {
    this.#els = els;
  }

  /** @param {{ line: string, url: string, emailHref: string }} content */
  show({ line, url, emailHref }) {
    const els = this.#els;
    els.line.textContent = line;
    els.link.value = url;
    els.emailLink.href = emailHref;
    els.root.hidden = false;
  }

  hide() {
    this.#els.root.hidden = true;
  }

  /** Selects the link so it can be copied by hand. */
  selectLink() {
    this.#els.link.focus();
    this.#els.link.select();
  }

  /** @param {() => void} fn */
  onCopy(fn) {
    this.#els.copyButton.addEventListener('click', fn);
  }

  /** @param {() => void} fn  runs when the email link is opened (the mail app takes it from there) */
  onEmail(fn) {
    this.#els.emailLink.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onPlayAnyway(fn) {
    this.#els.playAnywayButton.addEventListener('click', fn);
  }
}
