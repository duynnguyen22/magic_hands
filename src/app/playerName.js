import { PLAYER_NAMES } from '../config.js';

/** localStorage key for the player's leaderboard name. */
const STORAGE_KEY = 'magicHands.playerName';

/**
 * Shape of a preset name: "<Adjective> <Noun> <1-99>"; the word lists and the cap are checked separately.
 * Exported as a string so the Supabase migration's copy can be compared with it in a test.
 */
export const PRESET_NAME_PATTERN = '^([A-Za-z]+) ([A-Za-z]+) ([1-9][0-9]?)$';

const PRESET_NAME_REGEX = new RegExp(PRESET_NAME_PATTERN);

/** Picks an index in 0..length-1 from rng (clamped in case rng returns 1). */
function pickIndex(rng, length) {
  return Math.min(length - 1, Math.floor(rng() * length));
}

/**
 * A random "<Adjective> <Noun> <n>" name. rng is called three times: adjective, noun, number.
 * @param {() => number} [rng]
 * @param {typeof PLAYER_NAMES} [names]
 * @returns {string}
 */
export function randomName(rng = Math.random, names = PLAYER_NAMES) {
  const adjective = names.ADJECTIVES[pickIndex(rng, names.ADJECTIVES.length)];
  const noun = names.NOUNS[pickIndex(rng, names.NOUNS.length)];
  const number = 1 + pickIndex(rng, names.MAX_NUMBER);
  return `${adjective} ${noun} ${number}`;
}

/**
 * True only for a name randomName could have made.
 * @param {unknown} name
 * @param {typeof PLAYER_NAMES} [names]
 * @returns {boolean}
 */
export function isPresetName(name, names = PLAYER_NAMES) {
  if (typeof name !== 'string') return false;
  const match = PRESET_NAME_REGEX.exec(name);
  if (!match) return false;
  const [, adjective, noun, number] = match;
  return names.ADJECTIVES.includes(adjective)
    && names.NOUNS.includes(noun)
    && Number(number) <= names.MAX_NUMBER;
}

/**
 * Saves the player's name.
 * @param {string} name
 * @param {Pick<Storage,'setItem'>} [storage]
 */
export function savePlayerName(name, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, name);
  } catch {
    // Storage may be blocked or full; the name still works for this visit, it just isn't kept.
  }
}

/**
 * The stored name when it is a preset name; otherwise a fresh random one, saved.
 * @param {Pick<Storage,'getItem'|'setItem'>} [storage]
 * @param {() => number} [rng]
 * @param {typeof PLAYER_NAMES} [names]
 * @returns {string}
 */
export function loadPlayerName(storage, rng = Math.random, names = PLAYER_NAMES) {
  let stored = null;
  try {
    stored = (storage ?? globalThis.localStorage).getItem(STORAGE_KEY);
  } catch {
    // Private windows can throw on access; hand out a fresh name (savePlayerName also tolerates it).
  }
  if (isPresetName(stored, names)) return stored;
  const name = randomName(rng, names);
  savePlayerName(name, storage);
  return name;
}

/**
 * The player's leaderboard name for this visit: loaded (or made) once, changed only by reroll.
 * @param {{ storage?: Pick<Storage,'getItem'|'setItem'>, rng?: () => number }} [opts]
 * @returns {{ get: () => string, reroll: () => string }} `reroll` picks a new name, saves it and returns it
 */
export function createPlayerNameStore({ storage, rng = Math.random } = {}) {
  let name = loadPlayerName(storage, rng);
  return {
    get: () => name,
    reroll() {
      name = randomName(rng);
      savePlayerName(name, storage);
      return name;
    },
  };
}
