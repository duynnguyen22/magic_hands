/** localStorage key: this browser has done (or skipped) the Rush practice. */
const STORAGE_KEY = 'magicHands.rushPracticed';

/**
 * Whether this browser has been through the practice before its first Rush round.
 * Blocked storage counts as practised: better no practice than practice before every round.
 * @param {Pick<Storage, 'getItem'>} [storage]
 */
export function hasPracticed(storage) {
  try {
    return (storage ?? globalThis.localStorage).getItem(STORAGE_KEY) === '1';
  } catch {
    // Private windows can throw on access; see above for why that counts as practised.
    return true;
  }
}

/** Remembers that the practice is done (or skipped). @param {Pick<Storage, 'setItem'>} [storage] */
export function markPracticed(storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, '1');
  } catch {
    // Storage may be blocked or full; hasPracticed already treats that as practised.
  }
}
