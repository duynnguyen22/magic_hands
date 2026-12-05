import { EVENTS } from '../config.js';
import { ratingFlag } from './ratingFlag.js';

/** The answers a player can give (the 😀😐🙁 buttons). */
const RATINGS = Object.freeze(['good', 'ok', 'bad']);

/**
 * The 2-tap rating on the results screen: asked until answered once per browser, then thanked.
 * @param {{ results: { onRate(fn: (value: string) => void): void, showRating(): void,
 *   hideRating(): void, thankRating(): void },
 *   track: (name: string, props?: object) => unknown,
 *   flag?: { isSet(): boolean, set(): void } }} deps
 * @returns {{ onRoundEnd(): void }}
 */
export function createRatingFlow({ results, track, flag = ratingFlag }) {
  // Per page, not per round: once answered, later taps do nothing.
  let answered = false;
  results.onRate((value) => {
    if (answered || !RATINGS.includes(value)) return;
    answered = true;
    track(EVENTS.RATING_GIVEN, { value }); // not awaited: track never rejects
    flag.set();
    results.thankRating();
  });
  return {
    onRoundEnd() {
      if (flag.isSet()) results.hideRating();
      else results.showRating();
    },
  };
}
