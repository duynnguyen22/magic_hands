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
 * @param {() => number} [deps.now]
 * @returns {(action: import('../types.js').Action) => void}
 */
export function createActionHandler({ stage, items, catalog, bursts, hearts, snow, toast, sfx, itemScale, now = () => performance.now() }) {
  const handlers = {
    spawn({ item, at }) {
      const obj = items.spawn(item, stage.toWorld(at));
      const def = catalog[item];
      bursts.spawn(obj.position.clone().add(new Vector3(0, itemScale, 0)), def.color);
      toast.show(pick(def.notes));
      sfx.play('spawn');
    },
    melt() {
      if (items.meltAll() === 0) {
        toast.show(MESSAGES.nothingToMelt);
        return;
      }
      toast.show(pick(MESSAGES.melt));
      sfx.play('melt');
    },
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

  return (action) => {
    const handle = handlers[action.type];
    if (!handle) {
      console.warn('Unknown action', action);
      return;
    }
    handle(action);
  };
}
