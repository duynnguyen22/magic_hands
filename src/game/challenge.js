import { CHALLENGE } from '../config.js';

/** Largest seed a link may carry (seeds are unsigned 32-bit). */
const MAX_SEED = 2 ** 32 - 1;
/** `<score>-<seed in base 36>`, nothing else. */
const VALUE_PATTERN = /^(\d+)-([0-9a-z]+)$/;
/** Anything but letters (any script, with accents), digits, spaces and simple name punctuation. */
const NAME_JUNK = /[^\p{L}\p{M}\p{N} '.-]/gu;

/**
 * A friend's round to beat: their score and the seed that replays their targets.
 * @typedef {{ score: number, seed: number, name: string | null }} Challenge
 */

/**
 * The query string (no leading `?`) that carries a challenge.
 * @param {{ score: number, seed: number, name?: string | null }} challenge
 * @param {typeof CHALLENGE} [rules]
 * @returns {string}
 */
export function challengeQuery({ score, seed, name = null }, rules = CHALLENGE) {
  const params = new URLSearchParams({ [rules.PARAM]: `${score}-${(seed >>> 0).toString(36)}` });
  const clean = cleanName(name, rules);
  if (clean) params.set(rules.NAME_PARAM, clean);
  return params.toString();
}

/**
 * Reads a challenge from a page's query string. A link anyone can edit: anything malformed
 * or out of range reads as no challenge at all.
 * @param {string} search  e.g. `location.search`
 * @param {typeof CHALLENGE} [rules]
 * @returns {Challenge | null}
 */
export function readChallenge(search, rules = CHALLENGE) {
  const params = new URLSearchParams(search);
  const match = VALUE_PATTERN.exec(params.get(rules.PARAM) ?? '');
  if (!match) return null;
  const score = Number(match[1]);
  const seed = parseInt(match[2], 36);
  if (score > rules.MAX_SCORE || seed > MAX_SEED) return null;
  return { score, seed, name: cleanName(params.get(rules.NAME_PARAM), rules) };
}

/**
 * The link to send a friend: this site's challenge-preview path with the challenge as its only query.
 * @param {string} pageUrl  e.g. `location.href`; only its origin is used
 * @param {{ score: number, seed: number, name?: string | null }} challenge
 * @returns {string}
 */
export function challengeUrl(pageUrl, challenge) {
  return `${new URL(pageUrl).origin}${CHALLENGE.LINK_PATH}?${challengeQuery(challenge)}`;
}

/**
 * How a finished round compares with the friend's score; null when nobody challenged.
 * @param {number} score
 * @param {Challenge | null} challenge
 * @returns {'won' | 'tied' | 'lost' | null}
 */
export function challengeOutcome(score, challenge) {
  if (!challenge) return null;
  if (score > challenge.score) return 'won';
  return score === challenge.score ? 'tied' : 'lost';
}

/** Plain text only, single spaces, capped; empty means no name. */
function cleanName(name, rules) {
  if (!name) return null;
  const clean = name.replace(NAME_JUNK, '').replace(/\s+/g, ' ').trim().slice(0, rules.NAME_MAX_CHARS).trim();
  return clean || null;
}
