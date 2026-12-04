import { createBrowserFlag } from './browserFlag.js';

/** This browser has answered (or been asked) the rating. Blocked storage counts as rated: never ask every round. */
export const ratingFlag = createBrowserFlag('magicHands.rated', { whenBlocked: true });
