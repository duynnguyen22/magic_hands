import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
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
  /** Shows the steps from the first; a run already open is restarted. @param {TourStep[]} steps */
  start(steps) {
    this.#driver?.destroy();
    let reached = 0;
    let completed = false;
    const tour = driver({
      showProgress: true,
      popoverClass: POPOVER_CLASS,
      nextBtnText: this.#labels.next,
      prevBtnText: this.#labels.prev,
      doneBtnText: this.#labels.done,
      steps: steps.map(({ element, title, text }) => ({ element, popover: { title, description: text } })),
      onHighlightStarted: () => { reached = tour.getActiveIndex() ?? reached; },
      // Overriding onNextClick means moving on is ours to do; Done is the only way to complete.
      onNextClick: () => {
        if (!tour.hasNextStep()) completed = true;
        tour.moveNext();
      },
      onDestroyed: () => {
        this.#driver = null;
        this.#onClose({ step: reached, completed });
      },
    });
    this.#driver = tour;
    tour.drive();
  }
}
