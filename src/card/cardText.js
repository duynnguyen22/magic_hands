/** localStorage key for the remembered card name. */
const STORAGE_KEY = 'magicHands.cardName';
/** Longest name shown on the ribbon (characters). */
const NAME_MAX_LENGTH = 30;

/**
 * Long local date, e.g. "30 November 2026".
 * @param {Date} date
 * @param {string} [locale] defaults to the browser locale
 * @returns {string}
 */
export function formatCardDate(date, locale) {
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Trim and cap a player-typed name.
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizeName(raw) {
  return String(raw ?? '').trim().slice(0, NAME_MAX_LENGTH);
}

/**
 * Read the remembered name ('' when none or storage is unavailable).
 * @param {Pick<Storage,'getItem'>} [storage]
 * @returns {string}
 */
export function loadName(storage) {
  try {
    return sanitizeName((storage ?? globalThis.localStorage).getItem(STORAGE_KEY));
  } catch {
    // Safari private mode / blocked storage throws; the name is a nicety, so start blank.
    return '';
  }
}

/**
 * Remember the name for next time.
 * @param {string} name
 * @param {Pick<Storage,'setItem'>} [storage]
 */
export function saveName(name, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, sanitizeName(name));
  } catch {
    // Storage may be blocked or full; losing the remembered name is harmless.
  }
}
