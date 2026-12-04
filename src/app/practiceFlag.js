import { createBrowserFlag } from './browserFlag.js';

/**
 * This browser has done (or skipped) the Rush practice. Blocked storage counts as practised:
 * better no practice than practice before every round.
 */
const flag = createBrowserFlag('magicHands.rushPracticed', { whenBlocked: true });

/**
 * Whether this browser has been through the practice before its first Rush round.
 * @param {Pick<Storage, 'getItem'>} [storage]
 */
export const hasPracticed = (storage) => flag.isSet(storage);

/** Remembers that the practice is done (or skipped). @param {Pick<Storage, 'setItem'>} [storage] */
export const markPracticed = (storage) => flag.set(storage);
