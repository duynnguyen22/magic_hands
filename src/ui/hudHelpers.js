/** Seconds per minute, for the round clock. */
const SECONDS_PER_MINUTE = 60;

/** Target-card animation classes; only one may be set, or the later CSS rule wins over the other. */
const TARGET_ANIMATIONS = Object.freeze(['pop', 'shake']);

/**
 * "0:42" from seconds left, rounded up so the clock reads 0:00 only when the round ends.
 * @param {number} s seconds left
 * @returns {string}
 */
export function formatClock(s) {
  const whole = Math.ceil(s);
  return `${Math.floor(whole / SECONDS_PER_MINUTE)}:${String(whole % SECONDS_PER_MINUTE).padStart(2, '0')}`;
}

/**
 * Restarts a CSS animation class on an element, clearing the other animation classes.
 * @param {HTMLElement} el
 * @param {string} className the animation class to (re)start
 * @param {readonly string[]} [all] every class that must not stay set beside it
 */
export function replay(el, className, all = TARGET_ANIMATIONS) {
  el.classList.remove(...all, className);
  void el.offsetWidth; // force reflow so the animation runs again
  el.classList.add(className);
}
