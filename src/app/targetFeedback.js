import { GAME } from '../config.js';
import { MESSAGES } from './messages.js';
import { gestureForItem } from '../gestures/gestureMap.js';

/** Sound for a bonus hit; the handler kept the effect quiet so the game owns the feedback. */
export const BONUS_SOUNDS = Object.freeze({ hearts: 'love', blizzard: 'wind' });

/**
 * What the target card shows: "Make a 🎁 ✌️", or a gold "BONUS ×3 🫶" for two-hand moves.
 * @param {import('../game/rushTargets.js').RushTarget} target
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} catalog
 */
export function describeTarget(target, catalog) {
  if (target.kind === 'item') {
    return {
      label: MESSAGES.gameMake, emoji: catalog[target.item].emoji,
      gesture: gestureForItem(target.item) ?? '', isBonus: false,
    };
  }
  return {
    label: MESSAGES.gameBonus, emoji: MESSAGES.bonusTargets[target.kind],
    gesture: MESSAGES.bonusGestures[target.kind], isBonus: true,
  };
}

/**
 * The real 3D item pops at the hand with sparkles, then melts quickly to keep the stage clear.
 * @param {object} deps  stage, items, catalog, bursts, sfx
 * @param {string} item  catalog key
 * @param {import('../types.js').NormPoint | undefined} at  where the hand was; nothing pops without it
 * @param {number} [lifetimeS]  seconds before the item melts
 */
export function popItem({ stage, items, catalog, bursts, sfx }, item, at, lifetimeS = GAME.ITEM_LIFETIME_S) {
  if (!at) return;
  const obj = items.spawn(item, stage.toWorld(at), { lifetimeS });
  bursts.spawn(obj.position, catalog[item].color);
  sfx.play('spawn');
}
