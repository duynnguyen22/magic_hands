import { createBrowserFlag } from './browserFlag.js';

/** This browser has answered the rating (set on an answer). Blocked storage counts as rated: never ask every round. */
export const ratingFlag = createBrowserFlag('magicHands.rated', { whenBlocked: true });
