/** Parts of the panel, found by their `data-stat` attribute inside the root. */
const PARTS = Object.freeze([
  'score', 'best', 'hits', 'bestStreak', 'newBest', 'playAgain', 'back', 'challenge', 'link', 'copyLink',
]);

/** Gesture Rush end-of-round panel: score, best, hits, longest streak, the challenge; Play again / Back. */
export class GameResults {
  #els;

  /** @param {HTMLElement} root  panel whose parts carry `data-stat="score"`, `"best"`, … */
  constructor(root) {
    this.#els = { root };
    PARTS.forEach((name) => { this.#els[name] = root.querySelector(`[data-stat="${name}"]`); });
  }

  /**
   * @param {{ score: number, best: number, hits: number, bestStreak: number, isNewBest: boolean,
   *   link: string, challengeLine: string }} r  `link`: this round as a challenge; `challengeLine`:
   *   who won against the friend ('' when nobody challenged)
   */
  show({ score, best, hits, bestStreak, isNewBest, link, challengeLine }) {
    const els = this.#els;
    els.score.textContent = String(score);
    els.best.textContent = String(best);
    els.hits.textContent = String(hits);
    els.bestStreak.textContent = String(bestStreak);
    els.newBest.hidden = !isNewBest;
    els.challenge.textContent = challengeLine;
    els.challenge.hidden = !challengeLine;
    els.link.value = link;
    els.root.hidden = false;
    els.playAgain.focus();
  }

  hide() {
    this.#els.root.hidden = true;
  }

  /** Selects the challenge link so it can be copied by hand. */
  selectLink() {
    this.#els.link.focus();
    this.#els.link.select();
  }

  /** @param {() => void} fn */
  onCopyLink(fn) {
    this.#els.copyLink.addEventListener('click', fn);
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
