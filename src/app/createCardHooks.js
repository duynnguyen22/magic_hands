import { MESSAGES } from './messages.js';
import { pick } from '../utils/math.js';
import { showCameraView } from './cameraView.js';
import { startLunge } from '../items/motions.js';
import { replay } from '../ui/hudHelpers.js';
import { CARD } from '../config.js';

const { SCARE } = CARD;

/** Confetti: this many sparkle bursts spread along the top of the card when it is complete. */
const CONFETTI_BURSTS = 5;
/** Confetti bursts sit at this card-space height (just under the title) … */
const CONFETTI_Y = 0.16;
/** … spread evenly between these card-space x positions. */
const CONFETTI_X = Object.freeze([0.1, 0.9]);

/**
 * Builds the CardMode hooks: how the app reacts to card events (3D items,
 * overlay, camera background, HUD, sound and toasts). Decides nothing itself;
 * CardMode says what happened.
 *
 * @param {object} deps
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {import('../ui/CardOverlay.js').CardOverlay} deps.overlay
 * @param {import('../ui/Countdown.js').Countdown} deps.countdown
 * @param {import('../ui/CardPreview.js').CardPreview} deps.preview
 * @param {import('../ui/CardHud.js').CardHud} deps.hud
 * @param {import('three').Object3D} deps.backdrop  the snowy night scenery
 * @param {HTMLVideoElement} deps.bgVideo  full-screen mirrored camera
 * @param {HTMLElement} deps.shakeTarget  the canvas that shakes at the scare
 * @param {() => void} deps.requestCapture  take the photo after the next render
 * @param {(index: number) => void} [deps.requestSnap]  take a photobooth-strip frame after the next render
 * @param {() => import('../card/CardMode.js').CardMode} deps.getCard  lazy: CardMode is built with these hooks
 * @returns {import('../card/CardMode.js').CardHooks}
 */
export function createCardHooks(deps) {
  const { stage, overlay, countdown, sfx } = deps;
  const placed = new Map(); // spot id → placed object, for the scare
  const scare = scareHooks(deps, placed);
  // Last phase/session announced, so a repeat announcement (Hide me) doesn't replay one-off effects.
  let lastPhase = 'off';
  let lastSession = null;

  function onPhase(phase) {
    const card = deps.getCard();
    const isNew = phase !== lastPhase || card.session !== lastSession;
    lastPhase = phase;
    lastSession = card.session;
    showView(deps, phase, card.hideMe);
    if (['preview', 'building', 'off'].includes(phase)) scare.setAngry(false);
    scare.onPhase(phase, isNew);
    if (phase === 'off') {
      overlay.hide();
      return;
    }
    overlay.show(card.template, stage.cardRect());
    overlay.setTitleVisible(phase !== 'building');
    if (isNew) onNewPhase(deps, placed, phase, card.template);
  }

  return {
    ...itemHooks(deps, placed),
    onLunge: scare.onLunge,
    onCrack: scare.onCrack,
    onPhase,
    onCountdown(n) {
      countdown.show(n);
      sfx.play('beep');
    },
    onCapture: deps.requestCapture,
    onSnap: ({ index }) => deps.requestSnap?.(index),
  };
}

/** One-off reactions when a phase is entered (not for a repeat announcement such as Hide me). */
function onNewPhase(deps, placed, phase, template) {
  // A fresh (or restarted) card starts empty, free-play leftovers included.
  if (phase === 'building') {
    placed.clear();
    deps.items.meltAll();
  }
  if (phase === 'celebrating') celebrate(deps, template);
  if (phase === 'countdown') deps.toast.show(MESSAGES.smile);
}

/** Items flying onto the card, tumbling off it, or melting when it is emptied. */
function itemHooks({ stage, items, catalog, bursts, toast, sfx }, placed) {
  return {
    /** `from` is the world point the item came from (see createActionHandler's spawn). */
    onPlace({ spot, item, from }) {
      placed.set(spot.id, items.place(item, from, () => stage.cardToWorld(spot), spot.size));
      bursts.spawn(from, catalog[item].color);
      toast.show(pick(catalog[item].notes));
      sfx.play('spawn');
    },
    onReject({ item, from, reason }) {
      items.reject(item, from);
      toast.show(reason === 'last' ? MESSAGES.cardLast(catalog[item].emoji) : pick(MESSAGES.cardWrong));
      sfx.play('boop');
    },
    onReset() {
      placed.clear();
      items.meltAll();
    },
  };
}

/** Camera or snowy backdrop, HUD state, and closing whatever the new phase doesn't use. */
function showView({ stage, hud, backdrop, bgVideo, countdown, preview }, phase, hideMe) {
  const isOn = phase !== 'off';
  const isCameraShown = isOn && !hideMe;
  hud.setActive(isOn, hideMe);
  showCameraView({ stage, backdrop, bgVideo }, isCameraShown);
  if (phase !== 'countdown') countdown.hide();
  if (phase !== 'preview') preview.close();
}

/** Confetti in the template's colours along the top of the card, a cheer and a toast. */
function celebrate({ stage, bursts, sfx, toast }, template) {
  const [x0, x1] = CONFETTI_X;
  const colors = Object.values(template.palette);
  for (let i = 0; i < CONFETTI_BURSTS; i++) {
    const x = x0 + ((x1 - x0) * i) / (CONFETTI_BURSTS - 1);
    bursts.spawn(stage.cardToWorld({ x, y: CONFETTI_Y }), colors[i % colors.length]);
  }
  sfx.play('cheer');
  toast.show(MESSAGES.cardDone);
}

/** The Surprise! finale: the last piece turns angry, lunges at the camera with a roar and a shake, and the border cracks at the peak. */
function scareHooks({ stage, sfx, shakeTarget, overlay, getCard }, placed) {
  const lastObject = () => {
    const spot = getCard().template.spots.find((s) => s.last);
    return spot && placed.get(spot.id);
  };
  return {
    setAngry: (isAngry) => lastObject()?.userData.setAngry?.(isAngry),
    onLunge({ spot }) {
      const obj = placed.get(spot.id);
      if (!obj) return;
      obj.userData.setAngry?.(true); // the scowl shows once the snowman has landed and the still beat is over
      startLunge(obj.userData.state, {
        from: obj.position,
        to: stage.cardToWorld(SCARE.PEAK_POINT),
        peakScale: SCARE.PEAK_SCALE,
        timing: SCARE,
      });
      sfx.play('roar');
      replay(shakeTarget, 'scare-shake', ['scare-shake']);
    },
    /** A repeat announcement (Hide me, `isNew` false) keeps the crack; a new card, a retake's scare or leaving clears it. */
    onPhase(phase, isNew) {
      if (isNew && ['building', 'scaring', 'off'].includes(phase)) overlay.clearCrack();
    },
    onCrack() {
      overlay.crack();
      sfx.play('crack');
    },
  };
}
