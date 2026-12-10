import { RACE } from '../config.js';

/**
 * Whether the round is in its double-points finale: the last RACE.DOUBLE_S seconds of normal time.
 * @param {number} timeLeftS
 * @param {typeof RACE} [rules]
 */
export const isDoubleTime = (timeLeftS, rules = RACE) => timeLeftS > 0 && timeLeftS <= rules.DOUBLE_S;

/**
 * Points for one race hit: the target's value (doubled in the finale), plus a streak bonus on every
 * RACE.STREAK_AT-th point in a row by the same player.
 * @param {{ isBonus: boolean, isDouble: boolean, streak: number }} hit  `streak` already counts this hit
 * @param {typeof RACE} [rules]
 * @returns {{ points: number, streakBonus: number }}  `points` includes `streakBonus`
 */
export function racePoints({ isBonus, isDouble, streak }, rules = RACE) {
  const base = (isBonus ? rules.BONUS_POINTS : rules.POINTS) * (isDouble ? rules.DOUBLE_FACTOR : 1);
  const streakBonus = streak > 0 && streak % rules.STREAK_AT === 0 ? rules.STREAK_BONUS : 0;
  return { points: base + streakBonus, streakBonus };
}

/**
 * Streaks after a point: the scorer's grows by one, everyone else's breaks.
 * @param {readonly number[]} streaks  per player
 * @param {number} scorer
 * @returns {number[]}
 */
export const nextStreaks = (streaks, scorer) => streaks.map((streak, player) => (player === scorer ? streak + 1 : 0));
