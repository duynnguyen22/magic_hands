/**
 * The yard the gestures build in free play, left to right as seen on screen.
 *
 * @typedef {object} DecorSpot
 * @property {string} id
 * @property {string} item     Catalog key.
 * @property {number} x        Screen x, 0..1 as seen (not mirrored).
 * @property {number} lift     How high above the ground the item's base lands, in the BASE
 *                             item's builder units (0 = on the snow). The app scales it by the
 *                             base's world size, so the stack follows the base's spot size.
 * @property {number} size     Multiplies ITEMS.SCALE, like a card spot.
 * @property {string} [base]   Id of the spot this one stands on; it must be filled first.
 */

/** Freezes a spot so the shared layout can't be edited at runtime. */
const spot = (id, item, x, { lift = 0, size, base } = {}) => Object.freeze({ id, item, x, lift, size, base });

/** Top of the snowman's top hat (builder units): the Santa hat stacks on it, on purpose. */
const SNOWMAN_HAT_TOP = 3.05;
/** Tip of the tree's own star topper (builder units): the big ⭐ hovers right above it. */
const TREE_TIP = 3.6;

/**
 * The eight spots, in hint order (tree first: it is the biggest piece and the star needs it).
 * The right edge stays clear of the legend; a 1:1 or portrait window squeezes the same order.
 * @type {ReadonlyArray<DecorSpot>}
 */
export const DECOR_SPOTS = Object.freeze([
  spot('tree', 'tree', 0.62, { size: 1.0 }),
  spot('star', 'star', 0.62, { lift: TREE_TIP, size: 0.42, base: 'tree' }),
  spot('snowman', 'snowman', 0.15, { size: 0.9 }),
  spot('hat', 'hat', 0.15, { lift: SNOWMAN_HAT_TOP, size: 0.62, base: 'snowman' }),
  spot('candy-l', 'candy', 0.35, { size: 0.65 }),
  spot('candy-r', 'candy', 0.43, { size: 0.65 }),
  spot('gift-l', 'gift', 0.52, { size: 0.65 }),
  spot('gift-r', 'gift', 0.72, { size: 0.65 }),
]);
