/** Parts of the leaderboard section, found by `data-stat` inside the results root. */
const PARTS = Object.freeze(['lbSection', 'lbTitle', 'lbName', 'lbReroll', 'lbList', 'lbRank', 'lbStatus']);

/**
 * The results screen's top-10 list (each name's best score): your name, the rows, your rank, and a
 * loading/error line. Only setName writes the name label, so a 🎲 reroll is never written over.
 */
export class LeaderboardPanel {
  #els = {};
  #labels;

  /**
   * @param {HTMLElement} root  results panel holding the leaderboard parts
   * @param {{ leaderboardTitle: string, leaderboardLoading: string, leaderboardError: string,
   *   leaderboardRank: (rank: number, total: number) => string, leaderboardKeyboard: string,
   *   rerollName: string }} labels  texts from MESSAGES
   */
  constructor(root, labels) {
    this.#labels = labels;
    PARTS.forEach((name) => { this.#els[name] = root.querySelector(`[data-stat="${name}"]`); });
    this.#els.lbTitle.textContent = labels.leaderboardTitle;
    this.#els.lbReroll.textContent = labels.rerollName;
  }

  /** @param {string} name  the player's name shown above the list */
  setName(name) {
    this.#els.lbName.textContent = name;
  }

  /** @param {() => void} fn  called when the dice button is clicked */
  onRerollName(fn) {
    this.#els.lbReroll.addEventListener('click', fn);
  }

  /** Shows the section with the loading line and an empty list. */
  showLoading() {
    this.#clear();
    this.#setStatus(this.#labels.leaderboardLoading);
    this.#els.lbRank.hidden = true;
    this.#els.lbSection.hidden = false;
  }

  /**
   * Shows the top rows, highlighting the row of the name the round was played under. The board lists
   * each name's best score, which may not be this round's, so the row is matched by name alone.
   * @param {{ top: {name: string, score: number}[], name: string, rank: number|null,
   *   total: number|null, isKeyboard: boolean }} r  `rank` / `total`: among players (names) in this env
   */
  show({ top, name, rank, total, isKeyboard }) {
    const els = this.#els;
    this.#clear();
    this.#setStatus('');
    top.forEach((row) => els.lbList.append(this.#buildRow(row, row.name === name)));
    const rankLine = typeof rank === 'number' ? this.#labels.leaderboardRank(rank, total)
      : isKeyboard ? this.#labels.leaderboardKeyboard : '';
    els.lbRank.textContent = rankLine;
    els.lbRank.hidden = !rankLine;
    els.lbSection.hidden = false;
  }

  /** Empties the list and shows the error line. */
  showError() {
    this.#clear();
    this.#setStatus(this.#labels.leaderboardError);
    this.#els.lbRank.hidden = true;
    this.#els.lbSection.hidden = false;
  }

  /** Hides the whole leaderboard section (no backend configured). */
  hide() {
    this.#els.lbSection.hidden = true;
  }

  #buildRow({ name, score }, isYou) {
    const li = document.createElement('li');
    const nameEl = document.createElement('span');
    const scoreEl = document.createElement('span');
    nameEl.textContent = name;
    scoreEl.textContent = String(score);
    li.append(nameEl, scoreEl);
    li.classList.toggle('is-you', isYou);
    return li;
  }

  #clear() {
    this.#els.lbList.replaceChildren();
  }

  #setStatus(text) {
    this.#els.lbStatus.textContent = text;
    this.#els.lbStatus.hidden = !text;
  }
}
