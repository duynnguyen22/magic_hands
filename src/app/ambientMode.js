/**
 * Whether the backdrop's moving layer (aurora, smoke, shooting stars, twinkle) runs.
 * Only in free play: Gesture Rush needs a calm sky to read targets, and a card's
 * Hide me photo must not catch half an aurora.
 * @param {{ cardPhase: string, isGameActive: boolean }} state
 * @returns {boolean}
 */
export function isAmbientActive({ cardPhase, isGameActive }) {
  return cardPhase === 'off' && !isGameActive;
}

/**
 * Shader clock that stays small: float time loses precision after hours, which makes
 * twinkles and the aurora jitter. One jump per period is invisible in slow motion.
 * @param {number} t  elapsed seconds
 * @param {number} periodS
 * @returns {number}
 */
export const wrapTime = (t, periodS) => t % periodS;
