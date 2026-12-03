/** localStorage key for the Gesture Rush best score. */
const STORAGE_KEY = 'magicHands.rushBest';

/**
 * Best score saved in this browser (0 when none, unreadable, or storage is blocked).
 * @param {Pick<Storage,'getItem'>} [storage]
 * @returns {number}
 */
export function loadBest(storage) {
  try {
    const value = Number((storage ?? globalThis.localStorage).getItem(STORAGE_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    // Private windows can throw on access; they just have no best score.
    return 0;
  }
}

/**
 * Saves `score` when it beats the stored best.
 * @param {number} score
 * @param {Pick<Storage,'getItem'|'setItem'>} [storage]
 * @returns {{ best: number, isNewBest: boolean }} the best after this round
 */
export function recordScore(score, storage) {
  const previous = loadBest(storage);
  if (score <= previous) return { best: previous, isNewBest: false };
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, String(score));
  } catch {
    // Storage may be blocked or full; the round's result still shows, it just isn't kept.
  }
  return { best: score, isNewBest: true };
}
