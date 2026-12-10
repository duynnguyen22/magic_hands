import { BACKDROP, GAME } from '../config.js';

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
 * How deep into the flow state a Gesture Rush streak is: 0 at x1 (a calm sky), 1 at the top multiplier.
 * @param {number} multiplier  the streak multiplier (1 …)
 * @param {number} [topMultiplier]  GAME's highest multiplier
 * @returns {number} 0..1
 */
export function flowLevel(multiplier, topMultiplier = GAME.MULTIPLIERS[0][1]) {
  if (topMultiplier <= 1) return 0;
  return Math.min(1, Math.max(0, (multiplier - 1) / (topMultiplier - 1)));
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
 * Frame-loop wiring for the backdrop's moving layer: on in free play only, fed a wrapped clock. During a Rush
 * round the streak multiplier sets a flow level that brings the aurora back and quickens the snow.
 * @param {object} deps
 * @param {{ setActive: (isActive: boolean) => void, setFlow: (level: number) => void, breakFlow: () => void,
 *   update: (dt: number, t: number) => void }} deps.ambient
 * @param {{ setFlow: (level: number) => void }} deps.snow
 * @param {{ phase: string }} deps.card
 * @param {{ isActive: boolean, isPlaying: boolean, multiplier: number }} deps.game
 * @param {{ isActive: boolean }} deps.race
 * @param {number} [deps.wrapS]  shader clock period (BACKDROP.TIME_WRAP_S)
 * @returns {{ update: (dt: number, t: number) => void, breakFlow: () => void }}
 */
export function createAmbientFlow({ ambient, snow, card, game, race, wrapS = BACKDROP.TIME_WRAP_S }) {
  return {
    update(dt, t) {
      ambient.setActive(isAmbientActive({ cardPhase: card.phase, isGameActive: game.isActive, isRaceActive: race.isActive }));
      const level = game.isPlaying ? flowLevel(game.multiplier) : 0;
      ambient.setFlow(level);
      snow.setFlow(level);
      // A card's photo must never catch a fading aurora: cut it at once.
      if (card.phase !== 'off' || race.isActive) ambient.breakFlow();
      ambient.update(dt, wrapTime(t, wrapS));
    },
    /** A long Rush streak just broke: the aurora cuts out at once. */
    breakFlow() {
      ambient.breakFlow();
    },
  };
}
