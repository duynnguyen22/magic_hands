/**
 * The Daily challenge: one Gesture Rush seed per UTC day, so everyone plays the same 60-second target sequence that day
 * and the daily board compares like with like. Pure: callers pass the date.
 */

/** Spreads consecutive day numbers across the seed space (Knuth's multiplicative hash). */
const SEED_MIX = 2654435761;
const MS_PER_DAY = 86_400_000;
const PAD = 2;
const MONTH_OFFSET = 1; // Date months count from 0
const DAY_FIELDS = 3; // YYYY, MM, DD

/**
 * The UTC day a moment falls on.
 * @param {Date} date
 * @returns {string} `YYYY-MM-DD`
 */
export function dailyDay(date) {
  const two = (n) => String(n).padStart(PAD, '0');
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + MONTH_OFFSET)}-${two(date.getUTCDate())}`;
}

/**
 * The round seed for a day: everyone playing that day's daily gets it.
 * @param {string} day  `YYYY-MM-DD`
 * @returns {number} an unsigned 32-bit seed
 */
export function dailySeed(day) {
  const parts = day.split('-');
  if (parts.length !== DAY_FIELDS || parts.some((p) => !/^\d+$/.test(p))) throw new Error(`Not a day: ${day}`);
  return Math.imul(Number(parts.join('')), SEED_MIX) >>> 0;
}

/**
 * Which daily a finished round belongs to: today's, or yesterday's for a round that started before midnight UTC.
 * @param {number} seed  the round's seed
 * @param {Date} now
 * @returns {string | null}  the day, or null when the round was not a daily
 */
export function dailyDayOfSeed(seed, now) {
  const candidates = [now, new Date(now.getTime() - MS_PER_DAY)].map(dailyDay);
  return candidates.find((day) => dailySeed(day) === seed >>> 0) ?? null;
}
