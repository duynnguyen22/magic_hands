/** On <body> while the gate shows: CSS hides the HUD and start screen behind it. */
const GATED_CLASS = 'phone-gated';

/**
 * The laptop-only screen phones and tablets see instead of the game: the challenge line, the link
 * with a copy button, a share-sheet button (where the phone has one), an email-it-to-myself link,
 * and "Try anyway".
 */
export class PhoneGate {
  #els;

  /**
   * @param {{ body: HTMLElement, root: HTMLElement, line: HTMLElement, link: HTMLInputElement,
   *   copyButton: HTMLButtonElement, shareButton: HTMLButtonElement, emailLink: HTMLAnchorElement,
   *   playAnywayButton: HTMLButtonElement }} els
   */
  constructor(els) {
    this.#els = els;
  }

  /** @param {{ line: string, url: string, emailHref: string, canShare: boolean }} content */
  show({ line, url, emailHref, canShare }) {
    const els = this.#els;
    els.line.textContent = line;
    els.link.value = url;
    els.emailLink.href = emailHref;
    els.shareButton.hidden = !canShare;
    els.root.hidden = false;
    els.body.classList.add(GATED_CLASS);
  }

  hide() {
    this.#els.root.hidden = true;
    this.#els.body.classList.remove(GATED_CLASS);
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

  /** @param {() => void} fn  runs when the share button is tapped (it opens the system share sheet) */
  onShare(fn) {
    this.#els.shareButton.addEventListener('click', fn);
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
