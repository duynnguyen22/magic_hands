/** Parts of the panel, found by their `data-stat` attribute inside the root. */
const PARTS = Object.freeze(['score', 'best', 'hits', 'bestStreak', 'newBest', 'playAgain', 'back']);

/** Gesture Rush end-of-round panel: score, best, hits, longest streak; Play again / Back. */
export class GameResults {
  #els;

  /** @param {HTMLElement} root  panel whose parts carry `data-stat="score"`, `"best"`, … */
  constructor(root) {
    this.#els = { root };
    PARTS.forEach((name) => { this.#els[name] = root.querySelector(`[data-stat="${name}"]`); });
  }

  /**
   * @param {{ score: number, best: number, hits: number, bestStreak: number, isNewBest: boolean }} r
   */
  show({ score, best, hits, bestStreak, isNewBest }) {
    const els = this.#els;
    els.score.textContent = String(score);
    els.best.textContent = String(best);
    els.hits.textContent = String(hits);
    els.bestStreak.textContent = String(bestStreak);
    els.newBest.hidden = !isNewBest;
    els.root.hidden = false;
    els.playAgain.focus();
  }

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
