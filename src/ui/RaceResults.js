/** Parts of the panel, found by their `data-stat` attribute inside the root. */
const PARTS = Object.freeze(['line', 'score0', 'score1', 'playAgain', 'back']);

/** Gesture Race end panel: who won, both scores; Play again / Back. */
export class RaceResults {
  #els;

  /** @param {HTMLElement} root  panel whose parts carry `data-stat="line"`, `"score0"`, … */
  constructor(root) {
    this.#els = { root };
    PARTS.forEach((name) => { this.#els[name] = root.querySelector(`[data-stat="${name}"]`); });
  }

  /** @param {{ scores: readonly number[], line: string }} r  `line`: the winner (or tie) headline */
  show({ scores, line }) {
    const els = this.#els;
    els.line.textContent = line;
    els.score0.textContent = String(scores[0]);
    els.score1.textContent = String(scores[1]);
    els.root.hidden = false;
    els.playAgain.focus();
  }

  /** Hides the panel. */
  hide() {
    this.#els.root.hidden = true;
  }

  /** @param {() => void} fn */
  onPlayAgain(fn) {
    this.#els.playAgain.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onBack(fn) {
    this.#els.back.addEventListener('click', fn);
  }
}
