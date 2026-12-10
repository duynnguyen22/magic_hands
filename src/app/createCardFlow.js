import { MESSAGES } from './messages.js';
import { cardToScreen } from '../card/cardGeometry.js';
import { composeCard } from '../card/composeCard.js';
import { STRIP_SNAPS } from '../card/scareBeats.js';
import { formatCardDate, loadName } from '../card/cardText.js';
import { gestureForItem } from '../gestures/gestureMap.js';
import { keyForItem } from '../input/keyboard.js';

/** Fredoka weights painted on the card (title 700, ribbon 600). */
const CARD_FONTS = Object.freeze(['700 1em Fredoka', '600 1em Fredoka']);

/**
 * Card Mode wiring that needs the frame loop or the DOM: the layout picker,
 * starting a card, the per-frame spot hint, resizing, and taking the photo
 * right after a render (three.js clears its canvas, so it can't wait).
 *
 * @param {object} deps
 * @param {import('../card/CardMode.js').CardMode} deps.card
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../ui/CardOverlay.js').CardOverlay} deps.overlay
 * @param {import('../ui/LayoutPicker.js').LayoutPicker} deps.picker
 * @param {import('../ui/CardPreview.js').CardPreview} deps.preview
 * @param {import('./CardExport.js').CardExport} deps.exporter  lettering and Download of the photo
 * @param {import('../ui/Countdown.js').Countdown} deps.countdown
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {HTMLVideoElement} deps.bgVideo  full-screen camera (its frame goes into the photo)
 * @param {{ load: (font: string) => Promise<unknown> } | undefined} deps.fonts  document.fonts
 * @param {() => Date} [deps.today]
 * @returns {{ openPicker: () => void, closePicker: () => boolean, requestCapture: () => void,
 *   requestSnap: (index: number) => void, update: () => void, afterRender: () => void, resize: () => void }}
 */
export function createCardFlow(deps) {
  const { card, stage, overlay, picker, preview, toast } = deps;
  let isCapturePending = false;
  let pendingSnap = null; // a photobooth-strip frame to take after the next render
  /** @type {HTMLCanvasElement[]} the scare's strip frames so far; the capture photo is the last */
  let snaps = [];

  picker.onPick((templateId) => startCard(deps, templateId));
  preview.onRetake(() => card.retake());
  preview.onNewCard(() => card.newCard());

  return {
    /** Opens the layout picker (picking a layout starts the card). */
    openPicker() {
      picker.show();
      toast.show(MESSAGES.cardPick);
    },
    /** Closes the picker without picking (Esc). @returns {boolean} whether it was open */
    closePicker() {
      const wasOpen = picker.isOpen;
      picker.hide();
      return wasOpen;
    },
    /** CardMode hook target: take the photo after the next render. */
    requestCapture() {
      isCapturePending = true;
    },
    /** CardMode hook target: take strip frame `index` after the next render. @param {number} index */
    requestSnap(index) {
      pendingSnap = index;
    },
    /** Per frame, before render: glow + gesture emoji over the next empty spot. Needs no dt/t (AGENTS.md rule 10). */
    update() {
      showHint(deps);
    },
    /** Per frame, right after stage.render(): compose the photo if one was asked for. */
    afterRender() {
      if (pendingSnap !== null) {
        if (pendingSnap === 0) snaps = []; // a new scare (or a retake's) starts a new strip
        if (card.phase === 'scaring') snaps[pendingSnap] = takePhoto(deps);
        pendingSnap = null;
      }
      if (!isCapturePending) return;
      isCapturePending = false;
      if (card.phase === 'capturing') capture(deps, snaps);
      snaps = [];
    },
    /** Window resized: move the card window to the new rect (pinned items follow by themselves). */
    resize() {
      if (card.phase !== 'off') overlay.show(card.template, stage.cardRect());
    },
  };
}

function startCard({ card, picker, exporter, toast, bgVideo, fonts, today = () => new Date() }, templateId) {
  picker.hide();
  exporter.setLettering(loadName(), formatCardDate(today()));
  card.start(templateId);
  if (!bgVideo.srcObject) toast.show(MESSAGES.noCameraCard);
  // The overlay first paints with whatever font is ready; repaint once both
  // Fredoka weights are in so the title and ribbon never use the fallback.
  Promise.all(CARD_FONTS.map((font) => fonts?.load(font)))
    .then(() => exporter.refreshOverlay())
    .catch(() => {}); // offline or blocked font: the fallback paint stays, which is still readable
}

function showHint({ card, stage, overlay, bgVideo }) {
  // card.session is stale once Card Mode is off, so check the phase first.
  const spot = card.phase === 'building' ? card.session.nextSpot : null;
  if (!spot) {
    overlay.setHint(null);
    return;
  }
  // Without a camera the player uses the keyboard, and the legend is hidden on a card: show the key too.
  const key = bgVideo.srcObject ? '' : keyForItem(spot.item) ?? '';
  overlay.setHint(cardToScreen(spot, stage.cardRect()), gestureForItem(spot.item) ?? '', key);
}

/** The frameless photo of this frame: camera (unless hidden) + 3D scene. Same frame as stage.render() only. */
function takePhoto({ card, stage, bgVideo }) {
  return composeCard({
    video: card.hideMe ? null : bgVideo,
    sceneCanvas: stage.renderer.domElement,
    rect: stage.cardRect(),
    view: stage.viewport(),
    template: card.template,
    paintFrame: false,
  });
}

/**
 * Must run in the same frame as stage.render(), before three.js clears the canvas. A scare that snapped every strip
 * frame also gets its photobooth strip (the photo is its last frame).
 */
function capture(deps, snaps) {
  const { card, countdown, sfx, exporter } = deps;
  const photo = takePhoto(deps);
  countdown.flash();
  sfx.play('shutter');
  card.captured();
  const isStripComplete = snaps.length === STRIP_SNAPS && snaps.every(Boolean);
  exporter.open(photo, { stripPhotos: isStripComplete ? [...snaps, photo] : null });
}
