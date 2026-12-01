import { Vector3 } from 'three';
import { MESSAGES } from './messages.js';
import { pick } from '../utils/math.js';

const HEART_SPARKLE = 0xff5c9a;

/**
 * Builds the one function that carries out Actions. Inputs (gestures,
 * keyboard) only describe WHAT should happen; this decides HOW: which module
 * does the work, plus the sound, toast and sparkles that go with it.
 *
 * To add an action type: add a handler here and the type to types.js.
 *
 * @param {object} deps
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../effects/HeartShower.js').HeartShower} deps.hearts
 * @param {import('../effects/Snowfall.js').Snowfall} deps.snow
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {number} deps.itemScale  Sparkles appear this high above a new item.
 * @param {import('../card/CardMode.js').CardMode} deps.card  while on, items go to the card instead
 * @param {() => void} deps.openPicker  shows the card layout picker
 * @param {() => boolean} deps.closePicker  hides it without picking; true if it was open
 * @param {() => number} [deps.now]
 * @returns {(action: import('../types.js').Action) => void}
 */
export function createActionHandler(deps) {
  const handlers = { ...itemHandlers(deps), ...effectHandlers(deps), ...cardHandlers(deps) };

  return (action) => {
    const handle = handlers[action.type];
    if (!handle) {
      console.warn('Unknown action', action);
      return;
    }
    handle(action);
  };
}

/** spawn / melt: free play makes and melts items; on a card they fill it or start it over. */
function itemHandlers({ stage, items, catalog, bursts, toast, sfx, itemScale, card }) {
  const isCardOn = () => card.phase !== 'off';
  return {
    spawn({ item, at }) {
      if (isCardOn()) {
        card.offerItem(item, stage.toWorld(at)); // CardMode's hooks do the placing and the feedback
        return;
      }
      const obj = items.spawn(item, stage.toWorld(at));
      const def = catalog[item];
      bursts.spawn(obj.position.clone().add(new Vector3(0, itemScale, 0)), def.color);
      toast.show(pick(def.notes));
      sfx.play('spawn');
    },
    melt() {
      if (isCardOn()) {
        card.newCard();
        return;
      }
      if (items.meltAll() === 0) {
        toast.show(MESSAGES.nothingToMelt);
        return;
      }
      toast.show(pick(MESSAGES.melt));
      sfx.play('melt');
    },
  };
}

/** Effects that work the same in free play and on a card. */
function effectHandlers({ stage, bursts, hearts, snow, toast, sfx, now = () => performance.now() }) {
  return {
    blizzard() {
      snow.startBlizzard(now());
      toast.show(MESSAGES.blizzard);
      sfx.play('wind');
    },
    hearts({ at }) {
      const center = hearts.show(stage.toWorld(at));
      bursts.spawn(center, HEART_SPARKLE);
      toast.show(pick(MESSAGES.hearts));
      sfx.play('love');
    },
    toggleMute() {
      toast.show(sfx.toggleMute() ? MESSAGES.muted : MESSAGES.unmuted);
    },
  };
}

/** Entering, leaving and hiding yourself in Card Mode. */
function cardHandlers({ card, toast, openPicker, closePicker }) {
  return {
    cardStart() {
      // Mid-photo (celebrating → preview) the card is finished; the preview has its own New card.
      if (card.acceptsGestures) openPicker();
    },
    cardExit() {
      // Esc with the picker open (e.g. C pressed mid-card) only backs out of the picker.
      if (closePicker()) return;
      card.exit();
    },
    toggleHideMe() {
      if (card.phase === 'off') return; // only means something on a card; free play stays as it was
      // CardMode re-announces the phase, so the hooks swap camera/backdrop.
      toast.show(card.toggleHideMe() ? MESSAGES.hideMeOn : MESSAGES.hideMeOff);
    },
  };
}
