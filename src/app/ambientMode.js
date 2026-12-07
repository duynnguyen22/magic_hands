import { BACKDROP } from '../config.js';

/**
 * Whether the backdrop's moving layer (aurora, smoke, shooting stars, twinkle) runs.
 * Only in free play: Gesture Rush and Race need a calm sky to read targets, and a card's
 * Hide me photo must not catch half an aurora.
 * @param {{ cardPhase: string, isGameActive: boolean, isRaceActive?: boolean }} state
 * @returns {boolean}
 */
export function isAmbientActive({ cardPhase, isGameActive, isRaceActive = false }) {
  return cardPhase === 'off' && !isGameActive && !isRaceActive;
}

/**
 * Shader clock that stays small: float time loses precision after hours, which makes
 * twinkles and the aurora jitter. One jump per period is invisible in slow motion.
 * @param {number} t  elapsed seconds
 * @param {number} periodS
 * @returns {number}
 */
export const wrapTime = (t, periodS) => t % periodS;

/**
 * Frame-loop wiring for the backdrop's moving layer: on in free play only, fed a wrapped clock.
 * @param {object} deps
 * @param {{ setActive: (isActive: boolean) => void, update: (dt: number, t: number) => void }} deps.ambient
 * @param {{ phase: string }} deps.card
 * @param {{ isActive: boolean }} deps.game
 * @param {{ isActive: boolean }} deps.race
 * @param {number} [deps.wrapS]  shader clock period (BACKDROP.TIME_WRAP_S)
 * @returns {{ update: (dt: number, t: number) => void }}
 */
export function createAmbientFlow({ ambient, card, game, race, wrapS = BACKDROP.TIME_WRAP_S }) {
  return {
    update(dt, t) {
      ambient.setActive(isAmbientActive({ cardPhase: card.phase, isGameActive: game.isActive, isRaceActive: race.isActive }));
      ambient.update(dt, wrapTime(t, wrapS));
    },
  };
}
