import { MESSAGES } from './messages.js';
import { frameCard } from '../card/composeCard.js';
import { sanitizeName, saveName } from '../card/cardText.js';
import { downloadBlob, shareCard } from '../share/shareCard.js';

/** Name of the saved / shared PNG. */
const FILENAME = 'magic-hands-card.png';
/** Wait this long after the last keystroke before re-lettering the card (PNG encoding isn't free). */
const NAME_REPAINT_MS = 150;

/**
 * The finished card after the photo: keeps the frameless photo, re-letters
 * it when the name changes, and handles the preview's Share / Download buttons.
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
  /** @type {HTMLCanvasElement | null} what Share/Download save */
  #final = null;
  /** @type {Promise<Blob> | null} encoded early so Share runs while the click still counts as a user gesture */
  #png = null;
  #repaintTimer = 0;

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
    preview.onShare(() => this.#save((png) => this.#share(png)));
    preview.onDownload(() => this.#save(async (png) => downloadBlob(png, FILENAME)));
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
   */
  open(photo) {
    clearTimeout(this.#repaintTimer);
    this.#repaintTimer = 0;
    this.#photo = photo;
    this.#letter();
    this.#preview.open(this.#final, this.#name);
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
    this.#final = frameCard(this.#photo, this.#getTemplate(), { name: this.#name, date: this.#date });
    this.#png = toPngBlob(this.#final);
    this.#png.catch(() => {}); // reported by #save when a button actually needs it
  }

  async #share(png) {
    const result = await shareCard(png, { filename: FILENAME });
    // 'shared' / 'cancelled': the system share sheet already told the player what happened.
    if (result === 'downloaded') this.#toast.show(MESSAGES.downloaded);
    else if (result === 'downloadedNoCaption') this.#toast.show(MESSAGES.downloadedNoCaption);
  }

  /** Runs `use` with the current PNG. A button click is a user-facing edge: show failures, don't throw. */
  async #save(use) {
    this.#flushName();
    if (!this.#png) return;
    try {
      await use(await this.#png);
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
