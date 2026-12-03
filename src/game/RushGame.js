import { GAME } from '../config.js';
import { clamp } from '../utils/math.js';
import { randomSeed, seededRng } from '../utils/seededRng.js';
import { multiplierFor, pointsFor, timeLimitS } from './rushScoring.js';
import { pickTarget } from './rushTargets.js';

/**
 * @typedef {'off' | 'countdown' | 'playing' | 'results'} RushPhase
 * @typedef {import('./rushTargets.js').RushTarget} RushTarget
 * @typedef {{ score: number, hits: number, bestStreak: number, seed: number }} RushStats  `seed` replays the round
 * @typedef {{
 *   onPhase?: (phase: RushPhase) => void,
 *   onCountdown?: (n: number) => void,
 *   onTarget?: (e: { target: RushTarget, limitS: number }) => void,
 *   onHit?: (e: { target: RushTarget, points: number, score: number, streak: number,
 *     multiplier: number, at?: import('../types.js').NormPoint }) => void,
 *   onWrong?: (e: { item: string, target: RushTarget, at?: import('../types.js').NormPoint }) => void,
 *   onTimeout?: (e: { target: RushTarget }) => void,
 *   onEnd?: (stats: RushStats) => void,
 * }} RushHooks
 */

/** Gesture Rush phase machine: count down, play a timed round, show results. No DOM, no three.js. */
export class RushGame {
  #hooks;
  #rules;
  #makeRng;
  #newSeed;
  #rng = null;     // this round's rng, from its seed
  #seed = null;
  #phase = 'off';
  #clockS = 0;     // time since construction, advanced only by update(dt)
  #elapsedS = 0;   // time in the current countdown step
  #count = 0;
  #roundS = 0;     // time into the round
  #target = null;
  #limitS = 0;
  #targetAgeS = 0;
  #lastBonusS = -Infinity;
  #lastBlizzardS = -Infinity; // round time of the last blizzard offered, hit or not
  #lastHit = { item: null, atS: -Infinity }; // for the held-pose grace
  #score = 0;
  #hits = 0;
  #streak = 0;
  #bestStreak = 0;

  /**
   * @param {{ hooks?: RushHooks, rules?: typeof GAME, makeRng?: (seed: number) => () => number,
   *   newSeed?: () => number }} [opts]  `makeRng`: a round's rng from its seed; `newSeed`: a seed for
   *   a round nobody challenged
   */
  constructor({ hooks = {}, rules = GAME, makeRng = seededRng, newSeed = randomSeed } = {}) {
    this.#hooks = hooks;
    this.#rules = rules;
    this.#makeRng = makeRng;
    this.#newSeed = newSeed;
  }

  /** @returns {RushPhase} */
  get phase() { return this.#phase; }
  get isActive() { return this.#phase !== 'off'; }
  get isPlaying() { return this.#phase === 'playing'; }
  /** @returns {RushTarget | null} */
  get target() { return this.#target; }
  get score() { return this.#score; }
  /** The seed of the current (or last) round: the same seed asks for the same targets. */
  get seed() { return this.#seed; }
  get streak() { return this.#streak; }
  get multiplier() { return multiplierFor(this.#streak, this.#rules); }
  /** Seconds left in the round. */
  get timeLeftS() { return Math.max(0, this.#rules.ROUND_S - this.#roundS); }
  /** Share of the current target's time still left, 1 → 0. */
  get targetLeftRatio() { return this.#limitS ? clamp(1 - this.#targetAgeS / this.#limitS, 0, 1) : 0; }

  /**
   * Starts a fresh round (from any phase) with the 3-2-1 countdown.
   * @param {number} [seed]  a challenge's seed; a new one when omitted
   */
  start(seed = this.#newSeed()) {
    this.#seed = seed >>> 0;
    this.#rng = this.#makeRng(this.#seed);
    this.#score = 0;
    this.#hits = 0;
    this.#streak = 0;
    this.#bestStreak = 0;
    this.#roundS = 0;
    this.#target = null;
    this.#limitS = 0;
    this.#lastBonusS = -Infinity;
    this.#lastBlizzardS = -Infinity;
    this.#lastHit = { item: null, atS: -Infinity };
    this.#enter('countdown');
    this.#showCount(this.#rules.COUNTDOWN_FROM);
  }

  /** Leaves the game. */
  exit() {
    if (this.#phase !== 'off') this.#enter('off');
  }

  /**
   * Checks an Action against the target. A held pose repeating the item just hit, and
   * two-hand moves or melts that aren't the target, are ignored rather than scolded.
   * @param {import('../types.js').Action} action
   * @returns {'hit' | 'wrong' | 'ignored'}
   */
  offerAction(action) {
    if (this.#phase !== 'playing') return 'ignored';
    if (action.type === 'blizzard') this.#lastBlizzardS = this.#roundS;
    if (this.#matches(action)) return this.#hit(action);
    if (action.type !== 'spawn' || this.#target.isBonus || this.#isHeldRepeat(action.item)) return 'ignored';
    this.#streak = 0;
    this.#hooks.onWrong?.({ item: action.item, target: this.#target, at: action.at });
    return 'wrong';
  }

  /** Advances the countdown, the round clock and the target timer. @param {number} dt seconds */
  update(dt) {
    this.#clockS += dt;
    if (this.#phase === 'countdown') this.#stepCountdown(dt);
    else if (this.#phase === 'playing') this.#stepRound(dt);
  }

  #stepCountdown(dt) {
    this.#elapsedS += dt;
    if (this.#elapsedS < this.#rules.STEP_S) return;
    if (this.#count > 1) {
      this.#showCount(this.#count - 1);
      return;
    }
    this.#enter('playing');
    this.#nextTarget();
  }

  #stepRound(dt) {
    this.#roundS += dt;
    this.#targetAgeS += dt;
    if (this.#roundS >= this.#rules.ROUND_S) {
      this.#enter('results');
      this.#hooks.onEnd?.({ score: this.#score, hits: this.#hits, bestStreak: this.#bestStreak, seed: this.#seed });
    } else if (this.#targetAgeS >= this.#limitS) {
      // A missed bonus only loses the chance: bonus moves are hard, don't punish trying.
      if (!this.#target.isBonus) this.#streak = 0;
      this.#hooks.onTimeout?.({ target: this.#target });
      this.#nextTarget();
    }
  }

  #matches(action) {
    const target = this.#target;
    if (target.kind === 'item') return action.type === 'spawn' && action.item === target.item;
    return action.type === target.kind;
  }

  #hit(action) {
    const target = this.#target;
    this.#streak += 1;
    this.#hits += 1;
    this.#bestStreak = Math.max(this.#bestStreak, this.#streak);
    const remainingS = this.#limitS - this.#targetAgeS;
    const points = pointsFor({ remainingS, limitS: this.#limitS, streak: this.#streak, isBonus: target.isBonus }, this.#rules);
    this.#score += points;
    if (target.item) this.#lastHit = { item: target.item, atS: this.#clockS };
    this.#hooks.onHit?.({
      target, points, score: this.#score, streak: this.#streak, multiplier: this.multiplier, at: action.at,
    });
    this.#nextTarget();
    return 'hit';
  }

  /** A held pose fires again every GESTURE.REPEAT_MS; each repeat extends the grace. */
  #isHeldRepeat(item) {
    const isRepeat = item === this.#lastHit.item && this.#clockS - this.#lastHit.atS < this.#rules.HELD_GRACE_S;
    if (isRepeat) this.#lastHit.atS = this.#clockS;
    return isRepeat;
  }

  #nextTarget() {
    const target = pickTarget(
      {
        previous: this.#target, elapsedS: this.#roundS, lastBonusS: this.#lastBonusS,
        lastBlizzardS: this.#lastBlizzardS, rng: this.#rng,
      },
      this.#rules,
    );
    if (target.isBonus) this.#lastBonusS = this.#roundS;
    this.#target = target;
    this.#limitS = timeLimitS(this.#streak, target.isBonus, this.#rules);
    this.#targetAgeS = 0;
    this.#hooks.onTarget?.({ target, limitS: this.#limitS });
  }

  #enter(phase) {
    this.#phase = phase;
    this.#elapsedS = 0;
    this.#hooks.onPhase?.(phase);
  }

  #showCount(n) {
    this.#count = n;
    this.#elapsedS = 0;
    this.#hooks.onCountdown?.(n);
  }
}
