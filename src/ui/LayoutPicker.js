import { paintCardFrame } from '../card/paintCardFrame.js';

/** Preview thumbnail size in CSS px (4:5, like the card). */
const THUMB_W = 96;
const THUMB_H = 120;
/** Thumbnails are painted at this pixel density so they stay crisp on retina screens. */
const THUMB_DENSITY = 2;

/**
 * Card style chooser: one button per template, each with a mini preview
 * painted by the same frame painter as the real card. A cancel button or a
 * tap on the dimmed backdrop closes it without picking (touch has no Esc).
 */
export class LayoutPicker {
  #root;
  #thumbs = [];
  #listeners = [];

  /**
   * @param {HTMLElement} root overlay element; buttons go inside its `.card` (or root itself)
   * @param {Record<string, import('../card/templates.js').CardTemplate>} templates
   * @param {{ cancelButton?: HTMLElement }} [opts] closes the picker; placed under the choices
   */
  constructor(root, templates, { cancelButton } = {}) {
    this.#root = root;
    const doc = root.ownerDocument;
    const list = doc.createElement('div');
    list.className = 'layout-options';
    for (const template of Object.values(templates)) list.append(this.#buildButton(doc, template));
    (root.querySelector('.card') ?? root).append(list, ...(cancelButton ? [cancelButton] : []));
    cancelButton?.addEventListener('click', () => this.hide());
    root.addEventListener('click', (event) => {
      if (event.target === root) this.hide(); // the backdrop, not the card or its buttons
    });
  }

  /** Whether the picker is showing. */
  get isOpen() {
    return !this.#root.hidden;
  }

  /** @param {(id: string) => void} fn called with the picked template id */
  onPick(fn) {
    this.#listeners.push(fn);
  }

  /** Shows the picker and focuses the first choice so Enter picks it. */
  show() {
    this.#root.hidden = false;
    this.#paintThumbs();
    this.#root.querySelector('.layout-btn')?.focus();
  }

  /** Hides the picker (after a pick or when leaving Card Mode). */
  hide() {
    this.#root.hidden = true;
  }

  #buildButton(doc, template) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'layout-btn';
    button.style.setProperty('--frame', template.palette.frame);
    button.style.setProperty('--accent', template.palette.accent);

    const thumb = doc.createElement('canvas');
    thumb.width = THUMB_W * THUMB_DENSITY;
    thumb.height = THUMB_H * THUMB_DENSITY;
    thumb.className = 'layout-thumb';
    this.#thumbs.push({ canvas: thumb, template });

    const label = doc.createElement('span');
    label.className = 'layout-name';
    label.textContent = `${template.emoji} ${template.name}`;

    button.append(thumb, label);
    button.addEventListener('click', () => this.#listeners.forEach((fn) => fn(template.id)));
    return button;
  }

  /** Repainted on every show so the thumbnails pick up Fredoka once it has loaded. */
  #paintThumbs() {
    for (const { canvas, template } of this.#thumbs) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      paintCardFrame(ctx, canvas.width, canvas.height, template, { showTitle: true });
    }
  }
}
