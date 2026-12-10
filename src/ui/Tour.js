import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
/** True when the element is laid out (not `display: none` or missing). @param {Element | null} el */
const isRendered = (el) => Boolean(el && el.getClientRects().length > 0);
/** The popover's CSS hook (tour.css). */
const POPOVER_CLASS = 'mh-tour';
/**
 * @typedef {{ element: string, title: string, text: string }} TourStep  `element`: a CSS selector
 * @typedef {{ step: number, completed: boolean }} TourClose  `step`: 0-based index reached; `completed`: Done was clicked
 */
/**
 * The newbie screen tour: a dimmed page with one part spotlit at a time and a popover beside it.
 * Adapter: the ONLY file that knows driver.js. Esc, the ✕ and a click outside close it early.
 */
export class Tour {
  #labels;
  #onClose;
  /** @type {ReturnType<typeof driver> | null} */
  #driver = null;
  /**
   * @param {{ labels: { next: string, prev: string, done: string }, onClose: (result: TourClose) => void }} opts
   *   `onClose` fires once per run, however the tour closed
   */
  constructor({ labels, onClose }) {
    this.#labels = labels;
    this.#onClose = onClose;
  }
  /** True while the tour is on screen. */
  get isOpen() { return this.#driver?.isActive() ?? false; }
  /**
   * Shows the steps from the first; a run already open is restarted. Steps whose part isn't on screen
   * (the cheat sheet hides in narrow windows) are left out.
   * @param {TourStep[]} steps
   */
  start(steps) {
    this.#driver?.destroy();
    const shown = steps.filter(({ element }) => isRendered(document.querySelector(element)));
    const tour = driver({
      showProgress: true,
      popoverClass: POPOVER_CLASS,
      disableActiveInteraction: true, // a spotlit button would be dropped anyway (every Action is, while the tour is open)
      animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      nextBtnText: this.#labels.next,
      prevBtnText: this.#labels.prev,
      doneBtnText: this.#labels.done,
      steps: shown.map(({ element, title, text }) => ({ element, popover: { title, description: text } })),
      onDestroyed: (_el, _step, { index, reason }) => {
        this.#driver = null;
        this.#onClose({ step: index ?? 0, completed: reason === 'done' });
      },
    });
    this.#driver = tour;
    tour.drive();
  }
}
