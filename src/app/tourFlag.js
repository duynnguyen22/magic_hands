import { createBrowserFlag } from './browserFlag.js';
/**
 * This browser has seen the newbie tour (closed it any way). Blocked storage counts as toured:
 * better no tour than a tour on every visit.
 */
const flag = createBrowserFlag('magicHands.toured', { whenBlocked: true });
/** Whether this browser has been through the tour. @param {Pick<Storage, 'getItem'>} [storage] */
export const hasToured = (storage) => flag.isSet(storage);
/** Remembers that the tour was shown. @param {Pick<Storage, 'setItem'>} [storage] */
export const markToured = (storage) => flag.set(storage);
