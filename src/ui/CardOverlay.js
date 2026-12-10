import { CARD } from '../config.js';
import { paintCardFrame } from '../card/paintCardFrame.js';
import { clamp, easeOutBack } from '../utils/math.js';
import { SpotHint } from './SpotHint.js';

const { CRACK } = CARD.SCARE;

/** Overlay canvas resolution cap, same as the WebGL stage (sharper costs memory, not looks). */
const MAX_PIXEL_RATIO = 2;
/** Any Fredoka weight we paint with; loading it lets the first paint use the real font. */
const FONT_PROBE = '700 32px "Fredoka"';
/** The title drops in from this far above its resting place (fraction of the card height: off the top). */
const TITLE_DROP_FROM = -0.12;
/** Gentler overshoot than easeOutBack's default pop: the title lands with a small bounce. */
const TITLE_DROP_OVERSHOOT = 1.4;

/**
 * The live card window: positions itself over the 4:5 card rect, dims the
 * rest of the screen (CSS box-shadow), paints the frame, title and name/date
 * ribbon, and shows the next-spot hint. Purely visual: pointer-events: none.
 * Call show() again on resize with the new rect.
 */
export class CardOverlay {
  #root;
  #canvas;
  /** @type {SpotHint} */
  #hint;
  #pixelRatio;
  #fonts;
  /** @type {import('../card/templates.js').CardTemplate | null} */
  #template = null;
  #showTitle = false;
  #name = '';
  #date = '';
  #animation;
  /** performance.now() when the title drop started, or null when the title is at rest. */
  #dropStartMs = null;
  #dropId = 0; // bumps on every new drop so an older animation loop stops
  /** @type {import('../card/crackPattern.js').CrackState | null} null until crack() runs; chip gaps paint at any progress */
  #crack = null;
  #crackId = 0; // its own counter: the crack and the title drop must not stop each other

  /**
   * @param {{
   *   root: HTMLElement, frameCanvas: HTMLCanvasElement, hint: HTMLElement,
   *   pixelRatio?: () => number, fonts?: FontFaceSet, animation?: TitleAnimation,
   * }} els `pixelRatio`/`fonts`/`animation` default to the window's; injectable for tests.
   */
  constructor({
    root, frameCanvas, hint, pixelRatio = () => window.devicePixelRatio || 1, fonts = document.fonts,
    animation = windowAnimation(),
  }) {
    this.#root = root;
    this.#canvas = frameCanvas;
    this.#hint = new SpotHint(hint);
    this.#pixelRatio = pixelRatio;
    this.#fonts = fonts;
    this.#animation = animation;
  }

  /**
   * Shows the card window at `rect` with the template's frame.
   * @param {import('../card/templates.js').CardTemplate} template
   * @param {{x:number,y:number,w:number,h:number}} rect CSS px
   */
  show(template, rect) {
    this.#template = template;
    Object.assign(this.#root.style, {
      left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px`,
    });
    const ratio = Math.min(this.#pixelRatio(), MAX_PIXEL_RATIO);
    this.#canvas.width = Math.round(rect.w * ratio);
    this.#canvas.height = Math.round(rect.h * ratio);
    this.#root.hidden = false;
    this.#repaint();
    // The first card may open before Fredoka has downloaded; repaint once it has.
    // A failed font load is harmless (the sans-serif fallback is already painted).
    this.#fonts?.load(FONT_PROBE).then(() => this.#repaint(), () => {});
  }

  /** Hides the card window and its hint. */
  hide() {
    this.#root.hidden = true;
    this.setHint(null);
  }

  /** @param {boolean} visible whether the template title is painted; it drops in when it appears */
  setTitleVisible(visible) {
    const isAppearing = visible && !this.#showTitle;
    this.#showTitle = visible;
    if (isAppearing && !this.#animation.reducedMotion()) {
      this.#dropTitle();
      return;
    }
    if (!visible) this.#dropStartMs = null;
    this.#repaint();
  }

  /** Repaints every animation frame until the title has landed. */
  #dropTitle() {
    const id = ++this.#dropId;
    this.#dropStartMs = this.#animation.now();
    const step = () => {
      if (id !== this.#dropId || this.#dropStartMs === null) return; // replaced or hidden meanwhile
      const isLanded = this.#dropProgress() >= 1;
      if (isLanded) this.#dropStartMs = null;
      this.#repaint();
      if (!isLanded) this.#animation.requestFrame(step);
    };
    step();
  }

  /** 0..1 through the title drop; 1 when no drop is running. */
  #dropProgress() {
    if (this.#dropStartMs === null) return 1;
    const elapsedS = (this.#animation.now() - this.#dropStartMs) / 1000;
    return clamp(elapsedS / CARD.TITLE_DROP_S, 0, 1);
  }

  /** Starts the Surprise! crack now: it grows, its chips fall, then it rests. Survives show() and hide(). */
  crack() {
    const id = ++this.#crackId;
    const settledS = Math.max(CRACK.GROW_S, CRACK.CHIP_FALL_S);
    const startMs = this.#animation.now();
    const step = () => {
      if (id !== this.#crackId) return; // replaced or cleared meanwhile
      const elapsedS = (this.#animation.now() - startMs) / 1000;
      const isSettled = this.#animation.reducedMotion() || elapsedS >= settledS;
      this.#crack = isSettled
        ? { progress: 1, fallS: Infinity }
        : { progress: clamp(elapsedS / CRACK.GROW_S, 0, 1), fallS: elapsedS };
      this.#repaint();
      if (!isSettled) this.#animation.requestFrame(step);
    };
    step();
  }

  /** Removes the crack on the next paint and stops a running crack animation. */
  clearCrack() {
    this.#crackId++;
    if (!this.#crack) return;
    this.#crack = null;
    this.#repaint();
  }

  /**
   * Glowing pulse + gesture emoji over the next empty spot, plus a key badge for keyboard players.
   * @param {{x:number,y:number} | null} screenPoint CSS px; null hides the hint
   * @param {string} [emoji]
   * @param {string} [key] the key that fills the spot; empty shows no badge
   */
  setHint(screenPoint, emoji = '', key = '') {
    this.#hint.set(screenPoint, emoji, key);
  }

  /**
   * @param {string} name player's name (may be empty)
   * @param {string} date already formatted
   */
  setName(name, date) {
    this.#name = name;
    this.#date = date;
    this.#repaint();
  }

  #repaint() {
    if (!this.#template || this.#root.hidden) return;
    const { width, height } = this.#canvas;
    const ctx = this.#canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    const titleOffset = TITLE_DROP_FROM * (1 - easeOutBack(this.#dropProgress(), TITLE_DROP_OVERSHOOT));
    paintCardFrame(ctx, width, height, this.#template, {
      name: this.#name, date: this.#date, showTitle: this.#showTitle, titleOffset, crack: this.#crack,
    });
  }
}

/**
 * Frame timing for the title drop-in.
 * @typedef {{ now: () => number, requestFrame: (fn: () => void) => void, reducedMotion: () => boolean }} TitleAnimation
 */

/** @returns {TitleAnimation} the browser's clock, frames and reduced-motion setting */
function windowAnimation() {
  return {
    now: () => performance.now(),
    requestFrame: (fn) => requestAnimationFrame(fn),
    reducedMotion: () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  };
}
