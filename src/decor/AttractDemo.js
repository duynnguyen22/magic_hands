import { DEMO } from '../config.js';
import { DECOR_SPOTS } from './decorLayout.js';

/** @typedef {{ atS: number, action: import('../types.js').Action }} DemoEvent  one Action at its time in a loop (s) */

/**
 * Lays out one loop: a spawn per spot in layout order, then the melt. Frozen, built once.
 * @param {ReadonlyArray<import('./decorLayout.js').DecorSpot>} spots
 * @param {typeof DEMO} timing
 * @returns {{ events: ReadonlyArray<DemoEvent>, cycleS: number }}
 */
function buildTimeline(spots, timing) {
  const events = [];
  let t = timing.START_S;
  spots.forEach((spot, i) => {
    if (i > 0) t += spot.item === spots[i - 1].item ? timing.REPEAT_GAP_S : timing.STEP_S;
    // A NormPoint is camera space (not mirrored) and stage.toWorld mirrors x, while spot.x is screen x
    // as seen: 1 - spot.x makes the piece fly up from right under its own spot.
    const at = Object.freeze({ x: 1 - spot.x, y: timing.FROM_Y });
    events.push(Object.freeze({ atS: t, action: Object.freeze({ type: 'spawn', item: spot.item, at }) }));
  });
  const meltS = t + timing.HOLD_S;
  events.push(Object.freeze({ atS: meltS, action: Object.freeze({ type: 'melt' }) }));
  return { events: Object.freeze(events), cycleS: meltS + timing.REST_S };
}

/**
 * The laptop-only screen's attract loop: which Actions to send, and when, so the yard builds itself.
 * One loop: a `spawn` per spot in layout order (so a stacked spot always follows its base), the yard
 * stays complete for HOLD_S, a `melt`, REST_S of quiet, then again. Pure: time comes in through update(dt).
 */
export class AttractDemo {
  #events;
  #cycleS;
  #clockS = 0;      // demo time since the last reset, advanced only by update(dt)
  #loopStartS = 0;  // demo time at which the current loop began
  #next = 0;        // index in #events of the next Action to send

  /**
   * @param {{ spots?: ReadonlyArray<import('./decorLayout.js').DecorSpot>, timing?: typeof DEMO }} [opts]
   * @throws {Error} when `spots` is empty or the loop has no length (programmer errors)
   */
  constructor({ spots = DECOR_SPOTS, timing = DEMO } = {}) {
    if (!spots.length) throw new Error('AttractDemo needs at least one spot');
    const { events, cycleS } = buildTimeline(spots, timing);
    // A zero-length loop would make update() spin forever on one frame.
    if (!(cycleS > 0)) throw new Error(`AttractDemo loop must last > 0 s, got ${cycleS}`);
    this.#events = events;
    this.#cycleS = cycleS;
  }

  /** Length of one loop (s): START_S + the gaps + HOLD_S + REST_S. */
  get cycleS() { return this.#cycleS; }

  /**
   * Advances the demo clock by dt and returns every Action whose time falls in (before, before + dt],
   * in time order, across loop boundaries (a long dt never skips one).
   * @param {number} dt seconds (game time, already capped by the frame loop)
   * @returns {ReadonlyArray<import('../types.js').Action>}  empty most frames
   */
  update(dt) {
    this.#clockS += dt;
    const due = [];
    // A cursor (not a search by time) so float drift can never send an Action twice or skip one.
    while (this.#loopStartS + this.#events[this.#next].atS <= this.#clockS) {
      due.push(this.#events[this.#next].action);
      this.#next += 1;
      if (this.#next === this.#events.length) {
        this.#next = 0;
        this.#loopStartS += this.#cycleS;
      }
    }
    return due;
  }

  /** Back to the start of a loop (clock 0): the next update starts with START_S of quiet. */
  reset() {
    this.#clockS = 0;
    this.#loopStartS = 0;
    this.#next = 0;
  }
}
