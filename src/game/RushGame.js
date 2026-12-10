import { GAME } from '../config.js';
import { clamp } from '../utils/math.js';
import { randomSeed, seededRng } from '../utils/seededRng.js';
import { multiplierFor, pointsFor, timeLimitS } from './rushScoring.js';
import { RushPractice } from './RushPractice.js';
import { matchesTarget } from './rushTargets.js';
import { TargetQueue } from './TargetQueue.js';
import { finalSecondCrossed } from './finalSeconds.js';

/** @typedef {import('./rushTypes.js').RushPhase} RushPhase  @typedef {import('./rushTypes.js').RushTarget} RushTarget */

/** Gesture Rush phase machine: practise (first round), count down, play a timed round, show results. Pure. */
export class RushGame {
  #hooks; #rules; #makeRng; #newSeed; #practice;
  #queue = null;   // this round's targets, drawn from its seed's rng
  #seed = null;
  #phase = 'off';
  #clockS = 0;     // time since construction, advanced only by update(dt)
  #elapsedS = 0;   // time in the current countdown step
  #count = 0;
  #roundS = 0;     // time into the round
  #target = null;
  #limitS = 0; #targetAgeS = 0;
  #lastBlizzardS = -Infinity; // round time of the last blizzard offered, hit or not
  #lastHit = { item: null, atS: -Infinity }; // for the held-pose grace
  #score = 0; #hits = 0; #streak = 0; #bestStreak = 0;
  #round = 0;      // rounds started; tells one round from the next even when a seed repeats

  /**
   * @param {{ hooks?: import('./rushTypes.js').RushHooks, rules?: typeof GAME,
   *   makeRng?: (seed: number) => () => number, newSeed?: () => number }} [opts]  `makeRng`: a round's rng from its seed; `newSeed`: a seed for
   *   a round nobody challenged
   */
  constructor({ hooks = {}, rules = GAME, makeRng = seededRng, newSeed = randomSeed } = {}) {
    this.#hooks = hooks; this.#rules = rules;
    this.#makeRng = makeRng; this.#newSeed = newSeed;
    this.#practice = new RushPractice(hooks);
  }

  /** @returns {RushPhase} */
  get phase() { return this.#phase; }
  get isActive() { return this.#phase !== 'off'; }
  get isPlaying() { return this.#phase === 'playing'; }
  /** Gestures count now: a practice target or the round's. */
  get acceptsActions() { return this.#phase === 'playing' || this.#phase === 'practice'; }
  /** @returns {RushTarget | null} */
  get target() { return this.#target; }
  /** @returns {RushTarget | null} the target after this one (the HUD's "Next" preview) */ get upcoming() { return this.isPlaying ? this.#queue.upcoming : null; }
  get score() { return this.#score; }
  /** The seed of the current (or last) round: the same seed asks for the same targets. */
  get seed() { return this.#seed; }
  /** How many rounds start() has begun: changes exactly when a new round starts. */
  get round() { return this.#round; }
  get streak() { return this.#streak; }
  get multiplier() { return multiplierFor(this.#streak, this.#rules); }
  /** Seconds left in the round. */
  get timeLeftS() { return Math.max(0, this.#rules.ROUND_S - this.#roundS); }
  /** Share of the current target's time still left, 1 → 0. */
  get targetLeftRatio() { return this.#limitS ? clamp(1 - this.#targetAgeS / this.#limitS, 0, 1) : 0; }

  /**
   * Starts a fresh round (from any phase) with the 3-2-1 countdown, after untimed practice targets when
   * asked. Practice draws nothing from the round's rng, so a seed still asks for the same targets.
   * @param {number} [seed]  a challenge's seed; a new one when omitted
   * @param {{ practice?: boolean }} [opts]
   */
  start(seed = this.#newSeed(), { practice = false } = {}) {
    this.#round += 1; this.#seed = seed >>> 0;
    this.#queue = new TargetQueue(this.#makeRng(this.#seed), this.#rules);
    this.#score = 0; this.#hits = 0; this.#streak = 0; this.#bestStreak = 0;
    this.#roundS = 0; this.#target = null; this.#limitS = 0;
    this.#lastBlizzardS = -Infinity;
    this.#lastHit = { item: null, atS: -Infinity };
    this.#practice.stop();
    if (!practice || this.#rules.PRACTICE_ITEMS.length === 0) return this.#startCountdown();
    this.#enter('practice');
    this.#practice.start(this.#rules.PRACTICE_ITEMS);
  }

  /** Skips the rest of the practice and starts the countdown. */
  skipPractice() {
    if (this.#phase !== 'practice') return;
    this.#practice.stop({ skipped: true });
    this.#startCountdown();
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
    if (this.#phase === 'practice') return this.#practiceAction(action);
    if (this.#phase !== 'playing') return 'ignored';
    if (action.type === 'blizzard') this.#lastBlizzardS = this.#roundS;
    if (matchesTarget(this.#target, action)) return this.#hit(action);
    if (action.type !== 'spawn' || this.#target.isBonus || this.#isHeldRepeat(action.item)) return 'ignored';
    const lostStreak = this.#streak;
    this.#streak = 0;
    this.#hooks.onWrong?.({ item: action.item, target: this.#target, at: action.at, lostStreak });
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
    const leftBeforeS = this.timeLeftS;
    this.#roundS += dt;
    this.#targetAgeS += dt;
    const second = finalSecondCrossed(leftBeforeS, this.timeLeftS, this.#rules.FINAL_S);
    if (second !== null) this.#hooks.onFinalSecond?.(second);
    if (this.#roundS >= this.#rules.ROUND_S) {
      this.#enter('results');
      this.#hooks.onEnd?.({ score: this.#score, hits: this.#hits, bestStreak: this.#bestStreak, seed: this.#seed });
    } else if (this.#targetAgeS >= this.#limitS) {
      // A missed bonus only loses the chance: bonus moves are hard, don't punish trying.
      const lostStreak = this.#target.isBonus ? 0 : this.#streak;
      this.#streak -= lostStreak;
      this.#hooks.onTimeout?.({ target: this.#target, lostStreak });
      this.#nextTarget();
    }
  }

  #practiceAction(action) {
    const result = this.#practice.offer(action);
    if (result === 'hit' && !this.#practice.isOn) this.#startCountdown();
    return result;
  }

  #startCountdown() {
    this.#enter('countdown');
    this.#showCount(this.#rules.COUNTDOWN_FROM);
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
      isTierUp: this.multiplier > multiplierFor(this.#streak - 1, this.#rules),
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
    const target = this.#queue.next({ current: this.#target, elapsedS: this.#roundS, lastBlizzardS: this.#lastBlizzardS });
    this.#target = target;
    this.#limitS = timeLimitS(this.#streak, target.isBonus, this.#rules);
    this.#targetAgeS = 0;
    this.#hooks.onTarget?.({ target, upcoming: this.#queue.upcoming, limitS: this.#limitS });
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
