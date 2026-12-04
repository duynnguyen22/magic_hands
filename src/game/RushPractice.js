import { itemTarget, matchesTarget } from './rushTargets.js';

/**
 * The untimed practice before a browser's first Rush round: one target per practice item, in order.
 * Never scolds: only the right gesture counts. RushGame owns the phase; this owns the list.
 */
export class RushPractice {
  #hooks;
  /** @type {import('./rushTargets.js').RushTarget[]} targets still to make */
  #left = [];
  #total = 0;

  /** @param {Pick<import('./rushTypes.js').RushHooks, 'onPractice' | 'onPracticeHit' | 'onPracticeEnd'>} hooks */
  constructor(hooks) {
    this.#hooks = hooks;
  }

  /** True while a practice target is waiting. */
  get isOn() { return this.#left.length > 0; }

  /** @param {readonly string[]} items  catalog keys, in the order to practise them */
  start(items) {
    this.#left = items.map(itemTarget);
    this.#total = this.#left.length;
    this.#show();
  }

  /**
   * @param {import('../types.js').Action} action
   * @returns {'hit' | 'ignored'}  after the last hit, isOn is false and onPracticeEnd has run
   */
  offer(action) {
    if (!this.isOn || !matchesTarget(this.#left[0], action)) return 'ignored';
    this.#hooks.onPracticeHit?.({ target: this.#left.shift(), at: action.at });
    if (this.isOn) this.#show();
    else this.#hooks.onPracticeEnd?.({ skipped: false });
    return 'hit';
  }

  /** Ends the practice early. @param {{ skipped?: boolean }} [opts]  skipped: tell the hooks it was skipped */
  stop({ skipped = false } = {}) {
    const wasOn = this.isOn;
    this.#left = [];
    if (wasOn && skipped) this.#hooks.onPracticeEnd?.({ skipped: true });
  }

  #show() {
    const step = this.#total - this.#left.length + 1;
    this.#hooks.onPractice?.({ target: this.#left[0], step, total: this.#total });
  }
}
