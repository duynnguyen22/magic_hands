import { CardMode } from '../card/CardMode.js';
import { CARD_TEMPLATES } from '../card/templates.js';
import { CardOverlay, LayoutPicker, CardPreview, CardHud } from '../ui/index.js';
import { createCardHooks } from './createCardHooks.js';
import { createCardFlow } from './createCardFlow.js';
import { CardExport } from './CardExport.js';
import { MESSAGES } from './messages.js';

/**
 * Builds Card Mode for main.js: overlay, layout picker, preview, HUD buttons, the photo export, CardMode
 * with its hooks, and the card flow. Lives apart from main.js to keep the composition root short;
 * main.js still owns the DOM ids and passes the elements in.
 *
 * @param {object} deps
 * @param {{ body: HTMLElement, overlay: HTMLElement, frameCanvas: HTMLCanvasElement, hint: HTMLElement,
 *   picker: HTMLElement, pickerCancel: HTMLButtonElement, preview: HTMLElement, previewImage: HTMLImageElement,
 *   nameInput: HTMLInputElement, download: HTMLButtonElement, retake: HTMLButtonElement, newCard: HTMLButtonElement,
 *   cardButton: HTMLButtonElement, hideMeButton: HTMLButtonElement }} deps.els
 * @param {(action: import('../types.js').Action) => void} deps.dispatch  called by the HUD buttons, after main.js has built it
 * @param {object} deps.hooks  { stage, items, catalog, bursts, toast, sfx, countdown, backdrop, bgVideo, shakeTarget, fonts }
 *   (countdown comes from main.js: the game and the race use it too)
 * @returns {{ card: CardMode, cardFlow: ReturnType<typeof createCardFlow>, picker: LayoutPicker }}
 */
export function createCardSetup({ els, dispatch, hooks }) {
  const { stage, items, catalog, bursts, toast, sfx, countdown, backdrop, bgVideo, shakeTarget, fonts } = hooks;
  const overlay = new CardOverlay({ root: els.overlay, frameCanvas: els.frameCanvas, hint: els.hint });
  const picker = new LayoutPicker(els.picker, CARD_TEMPLATES, { cancelButton: els.pickerCancel });
  const preview = new CardPreview({
    root: els.preview, image: els.previewImage, nameInput: els.nameInput,
    download: els.download, downloadStrip: els.downloadStrip, retake: els.retake, newCard: els.newCard,
  });
  const hud = new CardHud({
    body: els.body, cardButton: els.cardButton, hideMeButton: els.hideMeButton,
    labels: { make: MESSAGES.makeCardButton, exit: MESSAGES.exitCardButton },
  });
  const exporter = new CardExport({ preview, overlay, toast, getTemplate: () => card.template });
  const card = new CardMode({
    hasCamera: () => Boolean(bgVideo.srcObject),
    hooks: createCardHooks({
      stage, items, catalog, bursts, toast, sfx, overlay, countdown, preview, hud, backdrop, bgVideo, shakeTarget,
      requestCapture: () => cardFlow.requestCapture(), requestSnap: (i) => cardFlow.requestSnap(i), getCard: () => card,
    }),
  });
  const cardFlow = createCardFlow({ card, stage, overlay, picker, preview, exporter, countdown, toast, sfx, bgVideo, fonts });
  hud.onCardButton(() => dispatch({ type: card.phase === 'off' ? 'cardStart' : 'cardExit' }));
  hud.onHideMe(() => dispatch({ type: 'toggleHideMe' }));
  return { card, cardFlow, picker };
}
