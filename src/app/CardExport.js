import { MESSAGES } from './messages.js';
import { frameCard } from '../card/composeCard.js';
import { composeStrip } from '../card/composeStrip.js';
import { photoCrack } from '../card/crackPattern.js';
import { sanitizeName, saveName } from '../card/cardText.js';
import { downloadBlob } from '../share/downloadBlob.js';

/** Names of the saved PNGs. */
const FILENAME = 'magic-hands-card.png';
const STRIP_FILENAME = 'magic-hands-strip.png';
/** Wait this long after the last keystroke before re-lettering the card (PNG encoding isn't free). */
const NAME_REPAINT_MS = 150;

/**
 * The finished card after the photo: keeps the frameless photo, re-letters
 * it when the name changes, and handles the preview's Download button.
 */
export class CardExport {
  #preview;
  #overlay;
  #toast;
  #getTemplate;
  #name = '';
  #date = '';
  /** @type {HTMLCanvasElement | null} photo + 3D scene, no frame */
  #photo = null;
  /** @type {HTMLCanvasElement | null} what Download saves */
  #final = null;
  /** @type {Promise<Blob> | null} encoded early so Download starts while the click still counts as a user gesture */
  #png = null;
  #repaintTimer = 0;
  /** @type {HTMLCanvasElement[] | null} a scare's photobooth frames (frameless), or null */
  #stripPhotos = null;
  /** @type {Promise<Blob> | null} the lettered strip, encoded early like #png */
  #stripPng = null;

  /**
   * @param {object} deps
   * @param {import('../ui/CardPreview.js').CardPreview} deps.preview
   * @param {import('../ui/CardOverlay.js').CardOverlay} deps.overlay  the live card shows the same name
   * @param {import('../ui/Toast.js').Toast} deps.toast
   * @param {() => import('../card/templates.js').CardTemplate} deps.getTemplate  the current card's layout
   */
  constructor({ preview, overlay, toast, getTemplate }) {
    this.#preview = preview;
    this.#overlay = overlay;
    this.#toast = toast;
    this.#getTemplate = getTemplate;
    preview.onNameChange((raw) => this.#onNameChange(raw));
    preview.onDownload(() => this.#save(async (png) => downloadBlob(png, FILENAME)));
    preview.onDownloadStrip(() => this.#save(async (png) => downloadBlob(png, STRIP_FILENAME), () => this.#stripPng));
  }

  /**
   * Sets the name and date lettered on the live card and the next photo.
   * @param {unknown} rawName
   * @param {string} date already formatted
   */
  setLettering(rawName, date) {
    this.#date = date;
    this.#setName(rawName);
  }

  /** Repaints the live card's lettering (e.g. once the card font has loaded). */
  refreshOverlay() {
    this.#overlay.setName(this.#name, this.#date);
  }

  #setName(raw) {
    this.#name = sanitizeName(raw);
    this.refreshOverlay();
  }

  /**
   * Shows the preview for a freshly taken photo.
   * @param {HTMLCanvasElement} photo from composeCard({ paintFrame: false })
   * @param {{ stripPhotos?: HTMLCanvasElement[] | null }} [opts]  a scare's photobooth frames, the photo last
   */
  open(photo, { stripPhotos = null } = {}) {
    clearTimeout(this.#repaintTimer);
    this.#repaintTimer = 0;
    this.#photo = photo;
    this.#stripPhotos = stripPhotos;
    this.#letter();
    this.#preview.open(this.#final, this.#name);
    this.#preview.setStripAvailable(Boolean(stripPhotos));
  }

  #onNameChange(raw) {
    this.#setName(raw);
    saveName(this.#name);
    clearTimeout(this.#repaintTimer);
    this.#repaintTimer = setTimeout(() => this.#flushName(), NAME_REPAINT_MS);
  }

  /** Re-letters now if a name edit is still waiting for its repaint. */
  #flushName() {
    if (!this.#repaintTimer) return;
    clearTimeout(this.#repaintTimer);
    this.#repaintTimer = 0;
    if (!this.#photo) return;
    this.#letter();
    this.#preview.showCard(this.#final);
  }

  /** Paints frame, title, name and date over the photo and starts encoding the PNG. */
  #letter() {
    const template = this.#getTemplate();
    this.#final = frameCard(this.#photo, template, { name: this.#name, date: this.#date, crack: photoCrack(template) });
    this.#png = toPngBlob(this.#final);
    this.#png.catch(() => {}); // reported by #save when a button actually needs it
    this.#stripPng = this.#stripPhotos ? toPngBlob(composeStrip(this.#stripPhotos, template, {
      name: this.#name, date: this.#date, createCanvas: makeCanvas,
    })) : null;
    this.#stripPng?.catch(() => {}); // same as #png
  }

  /** Runs `use` with the current PNG (the card's, or what `getPng` picks). A button click is a user-facing edge: show failures, don't throw. */
  async #save(use, getPng = () => this.#png) {
    this.#flushName(); // re-letters first, so getPng reads the PNG with the current name
    const png = getPng();
    if (!png) return;
    try {
      await use(await png);
    } catch (err) {
      console.error(err);
      this.#toast.show(MESSAGES.saveFailed);
    }
  }
}

/** @param {HTMLCanvasElement} canvas @returns {Promise<Blob>} */
function toPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('Could not encode the card as PNG'))), 'image/png');
  });
}

/** A blank canvas of a size. @param {number} w @param {number} h @returns {HTMLCanvasElement} */
function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
