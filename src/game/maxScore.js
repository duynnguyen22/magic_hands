import { GAME, LEADERBOARD } from '../config.js';

/**
 * The best a single hit and the bonus targets can score under the rules.
 * @param {typeof GAME} [rules]
 * @returns {{ maxPerHit: number, maxBonuses: number, bonusExtra: number }}
 *   `maxPerHit` is an instant hit at the top multiplier; `maxBonuses` how many bonus targets fit
 *   in a round; `bonusExtra` what a bonus target adds on top of `maxPerHit`.
 */
export function scoreBounds(rules = GAME) {
  const topMultiplier = Math.max(...rules.MULTIPLIERS.map(([, multiplier]) => multiplier));
  const maxPerHit = (rules.BASE_POINTS + rules.SPEED_POINTS) * topMultiplier;
  const maxBonuses = Math.floor((rules.ROUND_S - rules.BONUS_MIN_START_S) / rules.BONUS_GAP_S) + 1;
  return { maxPerHit, maxBonuses, bonusExtra: maxPerHit * (rules.BONUS_FACTOR - 1) };
}

/**
 * The highest score a round with this many hits can reach.
 * @param {number} hits
 * @param {typeof GAME} [rules]
 * @returns {number}
 */
export function maxPossibleScore(hits, rules = GAME) {
  const { maxPerHit, maxBonuses, bonusExtra } = scoreBounds(rules);
  return hits * maxPerHit + Math.min(hits, maxBonuses) * bonusExtra;
}

/**
 * Whether a score and hit count could have come from a real round (a cheap anti-tamper check).
 * @param {{ score: number, hits: number }} round
 * @param {typeof GAME} [rules]
 * @param {number} [maxHits]
 * @returns {boolean}
 */
export function isPlausibleScore({ score, hits }, rules = GAME, maxHits = LEADERBOARD.MAX_HITS) {
  return Number.isInteger(score) && Number.isInteger(hits)
    && hits >= 0 && hits <= maxHits
    && score >= 0 && score <= maxPossibleScore(hits, rules);
}
