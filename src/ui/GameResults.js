import { LeaderboardPanel } from './LeaderboardPanel.js';

/** Parts of the panel, found by their `data-stat` attribute inside the root. */
const PARTS = Object.freeze([
  'score', 'best', 'hits', 'bestStreak', 'newBest', 'playAgain', 'playDaily', 'back', 'challenge', 'link', 'copyLink',
  'ratingRow', 'ratingQuestion', 'ratingButtons', 'ratingThanks',
]);

/** Gesture Rush end-of-round panel: score, best, hits, longest streak, the challenge; Play again / Back. */
export class GameResults {
  #els;
  #board;

  /**
   * @param {HTMLElement} root  panel whose parts carry `data-stat="score"`, `"best"`, …
   * @param {Record<string, any>} labels
   *   leaderboard and rating texts from MESSAGES (`ratingQuestion`, `ratingThanks`, `ratingLabels`, plus the
   *   leaderboard ones LeaderboardPanel reads)
   */
  constructor(root, labels) {
    this.#els = { root };
    PARTS.forEach((name) => { this.#els[name] = root.querySelector(`[data-stat="${name}"]`); });
    this.#board = new LeaderboardPanel(root, labels);
    this.#els.ratingQuestion.textContent = labels.ratingQuestion;
    this.#els.ratingThanks.textContent = labels.ratingThanks;
    this.#els.ratingButtons.querySelectorAll('[data-rate]').forEach((button) => {
      button.setAttribute('aria-label', labels.ratingLabels[button.dataset.rate]);
    });
  }

  /** Shows the leaderboard's loading line (the name label is left to setName). */
  showLeaderboardLoading() { this.#board.showLoading(); }

  /** @param {Parameters<LeaderboardPanel['show']>[0]} r  top rows, the round's name, rank, total, keyboard flag */
  showLeaderboard(r) { this.#board.show(r); }

  /** Empties the leaderboard and says it is unavailable. */
  showLeaderboardError() { this.#board.showError(); }

  /** Hides the leaderboard section (no backend configured). */
  hideLeaderboard() { this.#board.hide(); }

  /** @param {string} name  the player's name shown above the list */
  setName(name) { this.#board.setName(name); }

  /** @param {() => void} fn  called when the dice button is clicked */
  onRerollName(fn) { this.#board.onRerollName(fn); }

  /** Shows the rating question with its buttons and no thanks line. */
  showRating() {
    this.#els.ratingButtons.hidden = false;
    this.#els.ratingQuestion.hidden = false;
    this.#els.ratingThanks.hidden = true;
    this.#els.ratingRow.hidden = false;
  }

  /** Swaps the question and buttons for the thanks line. */
  thankRating() {
    this.#els.ratingButtons.hidden = true;
    this.#els.ratingQuestion.hidden = true;
    this.#els.ratingThanks.hidden = false;
    this.#els.ratingRow.hidden = false;
  }

  /** Hides the rating row (already answered in this browser). */
  hideRating() {
    this.#els.ratingRow.hidden = true;
  }

  /** @param {(answer: 'good' | 'ok' | 'bad') => void} fn  one delegated click listener on the buttons */
  onRate(fn) {
    this.#els.ratingButtons.addEventListener('click', (event) => {
      const answer = event.target.closest?.('[data-rate]')?.dataset.rate;
      if (answer) fn(answer);
    });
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

  /** Hides the panel. */
  hide() {
    this.#els.root.hidden = true;
  }

  /** @param {string} link  replaces the challenge link (rebuilt after a 🎲 reroll) */
  setLink(link) {
    this.#els.link.value = link;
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
  onPlayDaily(fn) {
    this.#els.playDaily?.addEventListener('click', fn);
  }

  /** @param {() => void} fn */
  onBack(fn) {
    this.#els.back.addEventListener('click', fn);
  }
}
