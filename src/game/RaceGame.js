import { RACE } from '../config.js';
import { clamp } from '../utils/math.js';
import { randomSeed, seededRng } from '../utils/seededRng.js';
import { matchesTarget } from './rushTargets.js';
import { TargetQueue } from './TargetQueue.js';
import { finalSecondCrossed } from './finalSeconds.js';
import { isDoubleTime, nextStreaks, racePoints } from './raceScoring.js';

/** @typedef {import('./raceTypes.js').RacePhase} RacePhase  @typedef {import('./raceTypes.js').RaceTarget} RaceTarget */

/** Phases in which the shared target is up and gestures score. */
const LIVE = new Set(['playing', 'suddenDeath']);

/**
 * Gesture Race phase machine: count down, play a timed round for one shared target (double points in
 * its last seconds), break a tie with sudden death, show results. Pure.
 */
export class RaceGame {
  #hooks; #rules; #makeRng; #newSeed;
  #queue = null;   // this round's targets, drawn from its seed's rng
  #phase = 'off';
  #clockS = 0;     // time since construction, advanced only by update(dt)
  #elapsedS = 0;   // time in the current countdown step or in sudden death
  #count = 0;
  #roundS = 0;     // time into the round (stops at ROUND_S; sudden death has no clock)
  #target = null;
  #targetAgeS = 0;
  #lastBlizzardS = -Infinity; // round time of the last blizzard offered, hit or not
  #scores = [];
  #streaks = [];  // per player: points in a row (another player's point breaks it)
  #lastHits = []; // per player: { item, atS }, for the held-pose grace

  /**
   * @param {{ hooks?: import('./raceTypes.js').RaceHooks, rules?: typeof RACE,
   *   makeRng?: (seed: number) => () => number, newSeed?: () => number }} [opts]
   */
  constructor({ hooks = {}, rules = RACE, makeRng = seededRng, newSeed = randomSeed } = {}) {
    this.#hooks = hooks; this.#rules = rules;
    this.#makeRng = makeRng; this.#newSeed = newSeed;
    this.#resetScores();
  }

  /** @returns {RacePhase} */ get phase() { return this.#phase; }
  get isActive() { return this.#phase !== 'off'; }
  /** The target is up: normal time or sudden death. */ get isPlaying() { return LIVE.has(this.#phase); }
  /** Gestures count only while playing. */ get acceptsActions() { return this.isPlaying; }
  /** @returns {RaceTarget | null} */ get target() { return this.#target; }
  /** @returns {RaceTarget | null} the target after this one (the HUD's "Next" preview) */
  get upcoming() { return this.isPlaying ? this.#queue.upcoming : null; }
  /** A copy: one score per player. */ get scores() { return [...this.#scores]; }
  /** A copy: each player's points in a row. */ get streaks() { return [...this.#streaks]; }
  /** Seconds left in the round. */ get timeLeftS() { return Math.max(0, this.#rules.ROUND_S - this.#roundS); }
  /** Points count double now (the last seconds of normal time). */ get isDoublePoints() { return this.#phase === 'playing' && isDoubleTime(this.timeLeftS, this.#rules); }
  /** Share of the current target's time still left, 1 → 0. */
  get targetLeftRatio() {
    return this.isPlaying ? clamp(1 - this.#targetAgeS / this.#rules.TARGET_LIMIT_S, 0, 1) : 0;
  }
  /** The player strictly ahead, or null on a tie. */
  get leader() {
    const top = Math.max(...this.#scores);
    const ahead = this.#scores.flatMap((score, player) => (score === top ? [player] : []));
    return ahead.length === 1 ? ahead[0] : null;
  }

  /**
   * Starts a fresh round (from any phase) with the 3-2-1 countdown.
   * @param {number} [seed]  a new one when omitted
   */
  start(seed = this.#newSeed()) {
    this.#queue = new TargetQueue(this.#makeRng(seed >>> 0), this.#rules);
    this.#resetScores();
    this.#roundS = 0; this.#target = null; this.#targetAgeS = 0;
    this.#lastBlizzardS = -Infinity;
    this.#enter('countdown');
    this.#showCount(this.#rules.COUNTDOWN_FROM);
  }

  /** Leaves the game. */
  exit() {
    if (this.#phase !== 'off') this.#enter('off');
  }

  /**
   * Checks an Action against the shared target. Misses by two-hand moves, on a bonus target, or a held
   * pose repeating the item just hit (by either player) are ignored rather than scolded.
   * @param {import('../types.js').Action} action  `player` absent means player 0
   * @returns {'hit' | 'wrong' | 'ignored'}
   */
  offerAction(action) {
    const player = action.player ?? 0;
    if (!this.isPlaying || !Number.isInteger(player) || player < 0 || player >= this.#rules.PLAYERS) return 'ignored';
    if (action.type === 'blizzard') this.#lastBlizzardS = this.#roundS;
    if (matchesTarget(this.#target, action)) return this.#hit(player, action);
    if (action.type !== 'spawn' || this.#target.isBonus || this.#isHeldRepeat(player, action.item)) return 'ignored';
    this.#hooks.onWrong?.({ player, item: action.item, target: this.#target, at: action.at });
    return 'wrong';
  }

  /** Advances the countdown, the round clock and the target timer. @param {number} dt seconds */
  update(dt) {
    this.#clockS += dt;
    if (this.#phase === 'countdown') this.#stepCountdown(dt);
    else if (this.isPlaying) this.#stepRound(dt);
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
    this.#targetAgeS += dt;
    if (this.#phase === 'playing') this.#stepClock(dt);
    else this.#stepSuddenDeath(dt);
    if (this.isPlaying && this.#targetAgeS >= this.#rules.TARGET_LIMIT_S) {
      this.#hooks.onTimeout?.({ target: this.#target });
      this.#nextTarget();
    }
  }

  /** Normal time: final-second ticks, the double-points finale, and the end (or a tiebreak). */
  #stepClock(dt) {
    const leftBeforeS = this.timeLeftS;
    const wasDouble = this.isDoublePoints;
    this.#roundS = Math.min(this.#rules.ROUND_S, this.#roundS + dt);
    const second = finalSecondCrossed(leftBeforeS, this.timeLeftS, this.#rules.FINAL_S);
    if (second !== null) this.#hooks.onFinalSecond?.(second);
    if (!wasDouble && this.isDoublePoints) this.#hooks.onDoublePoints?.();
    if (this.#roundS < this.#rules.ROUND_S) return;
    if (this.leader === null) this.#enter('suddenDeath');
    else this.#finish();
  }

  /** Sudden death has no clock, only a cap: nobody scoring by then stays a tie. */
  #stepSuddenDeath(dt) {
    this.#elapsedS += dt;
    if (this.#elapsedS >= this.#rules.SUDDEN_DEATH_MAX_S) this.#finish();
  }

  #hit(player, action) {
    const target = this.#target;
    this.#streaks = nextStreaks(this.#streaks, player);
    const { points, streakBonus } = racePoints(
      { isBonus: target.isBonus, isDouble: this.isDoublePoints, streak: this.#streaks[player] }, this.#rules,
    );
    this.#scores[player] += points;
    // Everyone gets the grace: the slower player is still holding the pose the point just went for.
    if (target.item) this.#lastHits = this.#lastHits.map(() => ({ item: target.item, atS: this.#clockS }));
    this.#hooks.onHit?.({ player, target, points, streakBonus, streak: this.#streaks[player], scores: this.scores, at: action.at });
    if (this.#phase === 'suddenDeath') this.#finish();
    else this.#nextTarget();
    return 'hit';
  }

  #finish() {
    this.#enter('results');
    this.#hooks.onEnd?.({ scores: this.scores, winner: this.leader });
  }

  /** A held pose fires again every GESTURE.REPEAT_MS; each repeat extends the grace. */
  #isHeldRepeat(player, item) {
    const last = this.#lastHits[player];
    const isRepeat = item === last.item && this.#clockS - last.atS < this.#rules.HELD_GRACE_S;
    if (isRepeat) last.atS = this.#clockS;
    return isRepeat;
  }

  #resetScores() {
    const perPlayer = (make) => Array.from({ length: this.#rules.PLAYERS }, make);
    this.#scores = perPlayer(() => 0);
    this.#streaks = perPlayer(() => 0);
    this.#lastHits = perPlayer(() => ({ item: null, atS: -Infinity }));
  }

  #nextTarget() {
    const target = this.#queue.next({ current: this.#target, elapsedS: this.#roundS, lastBlizzardS: this.#lastBlizzardS });
    this.#target = target;
    this.#targetAgeS = 0;
    this.#hooks.onTarget?.({ target, upcoming: this.#queue.upcoming, limitS: this.#rules.TARGET_LIMIT_S });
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
