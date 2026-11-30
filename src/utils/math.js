/** Small pure helpers with no dependencies. */

export const randFloat = (min, max) => min + Math.random() * (max - min);

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Overshoots past 1 then settles: a bouncy "pop". */
export function easeOutBack(x, overshoot = 2.2) {
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}
