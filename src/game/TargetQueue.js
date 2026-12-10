import { pickTarget } from './rushTargets.js';

/** @typedef {import('./rushTargets.js').RushTarget} RushTarget */

/**
 * A one-target lookahead over pickTarget, shared by Gesture Rush and Gesture Race: the target after the
 * current one is drawn as soon as the current one shows, so the HUD can preview it ("Next: ⛄").
 * Draws come from the round's rng in a fixed order, so a seed still asks for the same targets while hits
 * come at the same moments. Pure.
 */
export class TargetQueue {
  #rules; #rng;
  /** @type {RushTarget | null} */
  #upcoming = null;
  #lastBonusS = -Infinity; // round time the last bonus became the current target

  /**
   * @param {() => number} rng  the round's rng
   * @param {{ BONUS_MIN_START_S: number, BONUS_GAP_S: number, BLIZZARD_REST_S: number,
   *   BONUS_CHANCE: number, BONUS_KINDS: readonly string[], ITEMS: readonly string[] }} rules
   */
  constructor(rng, rules) {
    this.#rng = rng;
    this.#rules = rules;
  }

  /** The target after the current one, or null before the first. @returns {RushTarget | null} */
  get upcoming() { return this.#upcoming; }

  /**
   * Promotes the previewed target to current and previews the one after it. A previewed blizzard the
   * wipe cooldown would now block (a stray wipe since it was drawn) is swapped for a fresh draw, so every
   * target stays reachable.
   * @param {{ current: RushTarget | null, elapsedS: number, lastBlizzardS: number }} state  `elapsedS`: round time
   * @returns {RushTarget} the new current target
   */
  next({ current, elapsedS, lastBlizzardS }) {
    let target = this.#upcoming;
    if (!target || !this.#isReachable(target, elapsedS, lastBlizzardS)) {
      target = this.#draw(current, elapsedS, lastBlizzardS);
    }
    if (target.isBonus) this.#lastBonusS = elapsedS;
    this.#upcoming = this.#draw(target, elapsedS, lastBlizzardS);
    return target;
  }

  #isReachable(target, elapsedS, lastBlizzardS) {
    return target.kind !== 'blizzard' || elapsedS - lastBlizzardS >= this.#rules.BLIZZARD_REST_S;
  }

  #draw(previous, elapsedS, lastBlizzardS) {
    return pickTarget({ previous, elapsedS, lastBonusS: this.#lastBonusS, lastBlizzardS, rng: this.#rng }, this.#rules);
  }
}
