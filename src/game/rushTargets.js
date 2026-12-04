import { GAME } from '../config.js';

/**
 * What the player must make next. Item targets name a catalog item; bonus targets are
 * the special moves (hearts, blizzard).
 * @typedef {{ kind: 'item' | 'hearts' | 'blizzard', item: string | null, isBonus: boolean }} RushTarget
 */

/** An item target, e.g. for practice. @param {string} item @returns {RushTarget} */
export const itemTarget = (item) => ({ kind: 'item', item, isBonus: false });

/**
 * Whether an Action makes the target: the target's item spawned, or its two-hand move.
 * @param {RushTarget} target
 * @param {import('../types.js').Action} action
 */
export function matchesTarget(target, action) {
  if (target.kind === 'item') return action.type === 'spawn' && action.item === target.item;
  return action.type === target.kind;
}

/** Picks from a list with an injected rng (0 ≤ rng() < 1). */
const pickWith = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

/**
 * Picks the next target. Never the same item twice in a row. A bonus comes now and then,
 * but not early in the round and never soon after the last one. A blizzard target waits until
 * the wipe cooldown from the last blizzard is over, so it is always reachable.
 * @param {{ previous: RushTarget | null, elapsedS: number, lastBonusS: number, lastBlizzardS?: number,
 *   rng: () => number }} state  `elapsedS`: seconds into the round; `lastBonusS` / `lastBlizzardS`:
 *   when the last bonus appeared / the last blizzard was made (-Infinity if none).
 * @param {typeof GAME} [rules]
 * @returns {RushTarget}
 */
export function pickTarget({ previous, elapsedS, lastBonusS, lastBlizzardS = -Infinity, rng }, rules = GAME) {
  const bonusAllowed = elapsedS >= rules.BONUS_MIN_START_S && elapsedS - lastBonusS >= rules.BONUS_GAP_S;
  const isBlizzardRested = elapsedS - lastBlizzardS >= rules.BLIZZARD_REST_S;
  const kinds = rules.BONUS_KINDS.filter((kind) => kind !== 'blizzard' || isBlizzardRested);
  if (rng() < rules.BONUS_CHANCE && bonusAllowed && kinds.length > 0) {
    return { kind: pickWith(kinds, rng), item: null, isBonus: true };
  }
  const choices = rules.ITEMS.filter((item) => item !== previous?.item);
  return itemTarget(pickWith(choices, rng));
}
