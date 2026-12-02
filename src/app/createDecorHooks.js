import { DECOR } from '../config.js';
import { MESSAGES } from './messages.js';
import { clamp, pick } from '../utils/math.js';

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
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {typeof DECOR} [deps.config]
 * @returns {import('../decor/DecorScene.js').DecorHooks}
 */
export function createDecorHooks(deps) {
  const { stage, items, catalog, spots, bursts, toast, sfx, config = DECOR } = deps;
  /** World point of a spot's base, now (re-read every frame so a resize is followed). */
  const target = (spot) => stage.groundToWorld({ x: spot.x, lift: spotLift(spot, spots, items, viewFit(stage, config)) });

  return {
    /** `from` is the world point the item flies from (the hand; see createActionHandler's spawn). */
    onPlace({ spot, item, from }) {
      items.place(item, from, () => target(spot), spot.size * viewFit(stage, config));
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
      // Nothing to show: melt (the only caller besides mode starts) has its own toast and sound.
    },
  };
}

/**
 * How much the pieces shrink in a window narrower than the layout was tuned for (1 = none),
 * so a portrait window still fits the whole yard side by side.
 * @param {{ viewSize: (z?: number) => { w: number, h: number } }} stage
 * @param {Pick<typeof DECOR, 'DESIGN_ASPECT' | 'MIN_FIT'>} config
 */
export function viewFit(stage, config) {
  const { w, h } = stage.viewSize(0);
  return clamp(w / h / config.DESIGN_ASPECT, config.MIN_FIT, 1);
}

/**
 * A spot's lift in world units: 0 on the ground; for a stacked spot, builder units of its
 * base × the base's world scale (so the stack follows the base's spot size).
 * @param {import('../decor/decorLayout.js').DecorSpot} spot
 * @param {ReadonlyArray<import('../decor/decorLayout.js').DecorSpot>} spots
 * @param {{ worldScale: (kind: string, sizeFactor: number) => number }} items
 * @param {number} fit  see viewFit
 */
export function spotLift(spot, spots, items, fit) {
  if (!spot.base) return 0;
  const base = spots.find((s) => s.id === spot.base);
  return spot.lift * items.worldScale(base.item, base.size * fit);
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
