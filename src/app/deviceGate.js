/**
 * Whether to show the "play this on your laptop" screen instead of the game. Magic Hands is made
 * for laptops and desktops: a device with no mouse or trackpad at all is a phone or tablet, while a
 * touch-screen laptop still has its trackpad. The player can always choose to try anyway.
 * @param {{ hasFinePointer: boolean, isOverridden: boolean }} device
 *   `hasFinePointer`: `matchMedia('(any-pointer: fine)').matches`
 * @returns {boolean}
 */
export function shouldGatePhone({ hasFinePointer, isOverridden }) {
  return !hasFinePointer && !isOverridden;
}
