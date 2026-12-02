import { DECOR } from '../config.js';
import { spotLift, viewFit } from './createDecorHooks.js';
import { gestureForItem } from '../gestures/gestureMap.js';
import { keyForItem } from '../input/keyboard.js';

/**
 * Free-play wiring that needs the frame loop: the per-frame hint over the yard's next
 * empty spot. Hidden while a card or the game is on (those own the screen).
 *
 * @param {object} deps
 * @param {import('../decor/DecorScene.js').DecorScene} deps.decor
 * @param {ReadonlyArray<import('../decor/decorLayout.js').DecorSpot>} deps.spots
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {import('../ui/SpotHint.js').SpotHint} deps.hint
 * @param {() => boolean} deps.isFreePlay  no card and no game on
 * @param {() => boolean} deps.hasCamera   keyboard players also see the key that fills the spot
 * @returns {{ update: () => void }}
 */
export function createDecorFlow({ decor, spots, stage, items, hint, isFreePlay, hasCamera }) {
  return {
    /** Per frame, before render: glow + gesture emoji over the next empty spot. Needs no dt/t (AGENTS.md rule 10). */
    update() {
      const spot = isFreePlay() ? decor.nextSpot : null;
      if (!spot) {
        hint.set(null);
        return;
      }
      const lift = spotLift(spot, spots, items, viewFit(stage, DECOR));
      const key = hasCamera() ? '' : keyForItem(spot.item) ?? '';
      hint.set(stage.groundToScreen({ x: spot.x, lift }), gestureForItem(spot.item) ?? '', key);
    },
  };
}
