import { paintCardFrame } from '../card/paintCardFrame.js';

/** Overlay canvas resolution cap, same as the WebGL stage (sharper costs memory, not looks). */
const MAX_PIXEL_RATIO = 2;
/** Any Fredoka weight we paint with; loading it lets the first paint use the real font. */
const FONT_PROBE = '700 32px "Fredoka"';

/**
 * The live card window: positions itself over the 4:5 card rect, dims the
 * rest of the screen (CSS box-shadow), paints the frame, title and name/date
 * ribbon, and shows the next-spot hint. Purely visual: pointer-events: none.
 * Call show() again on resize with the new rect.
 */
export class CardOverlay {
  #root;
  #canvas;
  #hint;
  #pixelRatio;
  #fonts;
  /** @type {import('../card/templates.js').CardTemplate | null} */
  #template = null;
  #showTitle = false;
  #name = '';
  #date = '';

  /**
   * @param {{
   *   root: HTMLElement, frameCanvas: HTMLCanvasElement, hint: HTMLElement,
   *   pixelRatio?: () => number, fonts?: FontFaceSet,
   * }} els `pixelRatio`/`fonts` default to the window's; injectable for tests.
   */
  constructor({ root, frameCanvas, hint, pixelRatio = () => window.devicePixelRatio || 1, fonts = document.fonts }) {
    this.#root = root;
    this.#canvas = frameCanvas;
    this.#hint = hint;
    this.#pixelRatio = pixelRatio;
    this.#fonts = fonts;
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

  /** @param {boolean} visible whether the template title is painted */
  setTitleVisible(visible) {
    this.#showTitle = visible;
    this.#repaint();
  }

  /**
   * Glowing pulse + gesture emoji over the next empty spot.
   * @param {{x:number,y:number} | null} screenPoint CSS px; null hides the hint
   * @param {string} [emoji]
   */
  setHint(screenPoint, emoji = '') {
    if (!screenPoint) {
      this.#hint.hidden = true;
      return;
    }
    this.#hint.textContent = emoji;
    this.#hint.style.left = `${screenPoint.x}px`;
    this.#hint.style.top = `${screenPoint.y}px`;
    this.#hint.hidden = false;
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
    paintCardFrame(ctx, width, height, this.#template, {
      name: this.#name, date: this.#date, showTitle: this.#showTitle,
    });
  }
}
