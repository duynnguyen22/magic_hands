import { CARD } from '../config.js';
import { CardSession } from './CardSession.js';
import { CARD_TEMPLATES } from './templates.js';

/**
 * @typedef {'off' | 'building' | 'celebrating' | 'countdown' | 'capturing' | 'preview'} Phase
 * @typedef {{
 *   onPhase?: (phase: Phase) => void,
 *   onPlace?: (e: { spot: import('./templates.js').Spot, item: string, from: unknown }) => void,
 *   onReject?: (e: { item: string, from: unknown }) => void,
 *   onCountdown?: (n: number) => void,
 *   onCapture?: () => void,
 *   onReset?: () => void,
 * }} CardHooks
 */

/** Phases in which hand input still drives the card. */
const INTERACTIVE = new Set(['off', 'building']);

/** Card Mode phase machine: build, celebrate, count down, capture, preview. No DOM, no three.js. */
export class CardMode {
  #hooks;
  #templates;
  #timing;
  #hasCamera;
  #phase = 'off';
  #template = null;
  #session = null;
  #elapsedS = 0; // time spent in the current phase or countdown step
  #count = 0; // countdown number currently shown
  #hideMeFlag = false;
  #clockS = 0; // time since construction, advanced only by update(dt)
  /** @type {Map<string, number>} item kind → #clockS when it was last placed on this card */
  #placedAtS = new Map();

  /**
   * @param {{ hooks?: CardHooks, templates?: Record<string, import('./templates.js').CardTemplate>,
   *   timing?: typeof CARD, hasCamera?: () => boolean }} [opts]
   */
  constructor({ hooks = {}, templates = CARD_TEMPLATES, timing = CARD, hasCamera = () => true } = {}) {
    this.#hooks = hooks;
    this.#templates = templates;
    this.#timing = timing;
    this.#hasCamera = hasCamera;
  }

  /** @returns {Phase} */
  get phase() { return this.#phase; }
  get template() { return this.#template; }
  get session() { return this.#session; }
  get acceptsGestures() { return INTERACTIVE.has(this.#phase); }
  get showsCursors() { return INTERACTIVE.has(this.#phase); }
  /** True when the user chose to hide their video, or there is no camera to show. */
  get hideMe() { return this.#hideMeFlag || !this.#hasCamera(); }

  /** Begins a fresh card from any phase. Throws on an unknown template id. */
  start(templateId) {
    const template = this.#templates[templateId];
    if (!template) throw new Error(`Unknown card template: ${templateId}`);
    this.#template = template;
    this.#session = new CardSession(template);
    this.#placedAtS.clear();
    this.#enter('building');
  }

  /**
   * Tries to put an item on the card. An item with no free spot is rejected,
   * unless its kind was placed less than REPLACE_GRACE_S ago: that is a held
   * pose repeating, not a wrong guess, so it is ignored without scolding.
   * @param {string} item catalog key
   * @param {unknown} from opaque origin (e.g. which hand), passed through to hooks
   * @returns {'placed' | 'rejected' | 'ignored'}
   */
  offerItem(item, from) {
    if (this.#phase !== 'building') return 'ignored';
    const spot = this.#session.place(item);
    if (!spot) {
      if (this.#wasJustPlaced(item)) {
        this.#placedAtS.set(item, this.#clockS); // each repeat extends the grace, however long the pose is held
        return 'ignored';
      }
      this.#hooks.onReject?.({ item, from });
      return 'rejected';
    }
    this.#placedAtS.set(item, this.#clockS);
    this.#hooks.onPlace?.({ spot, item, from });
    if (this.#session.isComplete) this.#enter('celebrating');
    return 'placed';
  }

  /** Advances celebration and countdown timers. @param {number} dt seconds */
  update(dt) {
    this.#clockS += dt;
    this.#elapsedS += dt;
    if (this.#phase === 'celebrating' && this.#elapsedS >= this.#timing.CELEBRATE_S) {
      this.#enter('countdown');
      this.#showCount(this.#timing.COUNTDOWN_FROM);
    } else if (this.#phase === 'countdown' && this.#elapsedS >= this.#timing.STEP_S) {
      if (this.#count > 1) this.#showCount(this.#count - 1);
      else {
        this.#enter('capturing');
        this.#hooks.onCapture?.();
      }
    }
  }

  /** The renderer finished taking the picture. */
  captured() {
    if (this.#phase === 'capturing') this.#enter('preview');
  }

  /** Counts down again for the same finished card. */
  retake() {
    if (this.#phase !== 'preview') return;
    this.#enter('countdown');
    this.#showCount(this.#timing.COUNTDOWN_FROM);
  }

  /** Empties the card and starts building again. */
  newCard() {
    if (this.#phase === 'off') return;
    this.#session.reset();
    this.#placedAtS.clear();
    this.#hooks.onReset?.();
    this.#enter('building');
  }

  /** Leaves Card Mode. */
  exit() {
    if (this.#phase === 'off') return;
    this.#hooks.onReset?.();
    this.#enter('off');
  }

  /** Flips the user's hide-me choice. @returns {boolean} the effective hideMe */
  toggleHideMe() {
    this.#hideMeFlag = !this.#hideMeFlag;
    // Re-announce the phase so the view re-reads hideMe.
    if (this.#phase !== 'off') this.#hooks.onPhase?.(this.#phase);
    return this.hideMe;
  }

  #wasJustPlaced(item) {
    const placedAtS = this.#placedAtS.get(item);
    return placedAtS !== undefined && this.#clockS - placedAtS < this.#timing.REPLACE_GRACE_S;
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
