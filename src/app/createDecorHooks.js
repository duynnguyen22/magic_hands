import { DECOR } from '../config.js';
import { MESSAGES } from './messages.js';
import { pick } from '../utils/math.js';

/** Confetti bursts spread evenly between these screen x positions. */
const CONFETTI_X = Object.freeze([0.1, 0.9]);

/**
 * Builds the DecorScene hooks: how the app shows yard events (3D items flying to their
 * spots or tumbling off, sparkles, sound, toasts). Decides nothing itself.
 *
 * @param {object} deps
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
 * @param {ReadonlyArray<import('../decor/decorLayout.js').DecorSpot>} deps.spots  the yard layout
 * @param {import('./DecorPlacement.js').DecorPlacement} deps.placement  spot → world point and size
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {typeof DECOR} [deps.config]
 * @returns {import('../decor/DecorScene.js').DecorHooks}
 */
export function createDecorHooks(deps) {
  const { items, catalog, spots, placement, bursts, toast, sfx, config = DECOR } = deps;

  return {
    /** `from` is the world point the item flies from (the hand; see createActionHandler's spawn). */
    onPlace({ spot, item, from }) {
      items.place(item, from, () => placement.target(spot), placement.size(spot));
      bursts.spawn(from, catalog[item].color);
      toast.show(pick(catalog[item].notes));
      sfx.play('spawn');
    },
    onReject({ item, from, reason }) {
      items.reject(item, from);
      toast.show(reason === 'base' ? MESSAGES.decorNotYet(baseEmoji(item, spots, catalog)) : pick(MESSAGES.cardWrong));
      sfx.play('boop');
    },
    onComplete() {
      celebrate(deps, config);
    },
    onReset() {
      placement.reset(); // nothing to show: melt and mode starts have their own feedback
    },
  };
}

/** Emoji of the item a stacked kind is waiting for (e.g. the ⛄ under the hat). */
function baseEmoji(item, spots, catalog) {
  const stacked = spots.find((s) => s.item === item && s.base);
  const base = spots.find((s) => s.id === stacked?.base);
  return base ? catalog[base.item].emoji : '';
}

/** Confetti along the top of the screen in the items' colours, a cheer and a toast. */
function celebrate({ stage, catalog, bursts, sfx, toast }, { CONFETTI_BURSTS, CONFETTI_Y }) {
  const [x0, x1] = CONFETTI_X;
  const colors = Object.values(catalog).map((def) => def.color);
  const { h } = stage.viewSize(0);
  const lift = (0.5 - CONFETTI_Y) * h - stage.groundY; // screen height CONFETTI_Y, as a lift above the ground
  for (let i = 0; i < CONFETTI_BURSTS; i++) {
    const x = x0 + ((x1 - x0) * i) / (CONFETTI_BURSTS - 1);
    bursts.spawn(stage.groundToWorld({ x, lift }), colors[i % colors.length]);
  }
  sfx.play('cheer');
  toast.show(MESSAGES.decorDone);
}
