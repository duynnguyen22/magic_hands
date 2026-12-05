/** Value stored once a flag is set. */
const SET_VALUE = '1';

/**
 * @typedef {object} BrowserFlag
 * @property {(storage?: Pick<Storage, 'getItem'>) => boolean} isSet Whether the flag was set in this browser.
 * @property {(storage?: Pick<Storage, 'setItem'>) => void} set Remembers the flag; never throws.
 */

/**
 * A once-per-browser yes/no flag kept in localStorage.
 * @param {string} storageKey localStorage key.
 * @param {{ whenBlocked: boolean }} options What isSet answers when storage can't be read.
 * @returns {BrowserFlag}
 */
export function createBrowserFlag(storageKey, { whenBlocked }) {
  return {
    isSet(storage) {
      try {
        return (storage ?? globalThis.localStorage).getItem(storageKey) === SET_VALUE;
      } catch {
        // Private windows can throw on access; the caller picks which answer is the lesser annoyance.
        return whenBlocked;
      }
    },
    set(storage) {
      try {
        (storage ?? globalThis.localStorage).setItem(storageKey, SET_VALUE);
      } catch {
        // Storage may be blocked or full: the flag just isn't kept. If reads are blocked too, isSet answers
        // whenBlocked; if only writes fail (full storage), isSet says false and the caller asks again next time.
      }
    },
  };
}
