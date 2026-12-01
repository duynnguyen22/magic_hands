import { GAME } from '../config.js';
import { clamp } from '../utils/math.js';

/**
 * Streak multiplier: x1, then higher once the streak reaches each GAME.MULTIPLIERS step.
 * @param {number} streak  Hits in a row.
 * @param {typeof GAME} [rules]
 * @returns {number}
 */
export function multiplierFor(streak, rules = GAME) {
  const step = rules.MULTIPLIERS.find(([from]) => streak >= from);
  return step ? step[1] : 1;
}

/**
 * Seconds the player gets for a target. Shrinks as the streak grows; bonus targets
 * (two-hand moves) always get BONUS_LIMIT_S.
 * @param {number} streak
 * @param {boolean} [isBonus]
 * @param {typeof GAME} [rules]
 * @returns {number}
 */
export function timeLimitS(streak, isBonus = false, rules = GAME) {
  if (isBonus) return rules.BONUS_LIMIT_S;
  return Math.max(rules.LIMIT_MIN_S, rules.LIMIT_START_S - rules.LIMIT_STEP_S * streak);
}

/**
 * Points for one hit: base + speed bonus, times the streak multiplier, times the bonus factor.
 * @param {{ remainingS: number, limitS: number, streak: number, isBonus: boolean }} hit
 *   `streak` already counts this hit.
 * @param {typeof GAME} [rules]
 * @returns {number} whole points
 */
export function pointsFor({ remainingS, limitS, streak, isBonus }, rules = GAME) {
  const speed = rules.SPEED_POINTS * clamp(remainingS / limitS, 0, 1);
  const factor = multiplierFor(streak, rules) * (isBonus ? rules.BONUS_FACTOR : 1);
  return Math.round((rules.BASE_POINTS + speed) * factor);
}
