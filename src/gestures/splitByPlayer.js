import { LM } from './landmarks.js';

/** One half of the camera image per player. */
const PLAYERS = 2;
/** Wrist x at or beyond this is the left half as the players see it (the image is not mirrored). */
const CENTRE_X = 0.5;
/** MediaPipe adds a digit to a handedness label when two hands share it in the whole frame. */
const FRAME_SUFFIX = /\d+$/;

/**
 * Splits one camera frame into the two players' halves. Each hand goes to the
 * half its wrist is in. Within a half a hand's key is its handedness label, so
 * a suffix from the whole frame is dropped; two hands of the same handedness
 * in one half get their index in that half appended to keep them apart.
 *
 * @param {import('../types.js').HandFrame} frame
 * @returns {[import('../types.js').HandFrame, import('../types.js').HandFrame]}
 *   Index 0 is the left half as the players see it, index 1 the right.
 */
export function splitByPlayer(frame) {
  const halves = Array.from({ length: PLAYERS }, () => []);
  for (const hand of frame.hands) {
    const side = hand.landmarks[LM.WRIST].x >= CENTRE_X ? 0 : 1;
    halves[side].push(hand);
  }
  return [halves[0], halves[1]].map((hands) => ({
    hands: keyHands(hands),
    aspect: frame.aspect,
  }));
}

/**
 * Gives each hand of one half a key that is unique within that half.
 * Returns fresh hand objects; the landmarks arrays are shared, not copied.
 *
 * @param {import('../types.js').Hand[]} hands
 * @returns {import('../types.js').Hand[]}
 */
function keyHands(hands) {
  const taken = new Set();
  return hands.map((hand, index) => {
    const base = hand.key.replace(FRAME_SUFFIX, '');
    const key = taken.has(base) ? `${base}${index}` : base;
    taken.add(key);
    return { ...hand, key };
  });
}
