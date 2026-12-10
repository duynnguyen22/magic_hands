/** Parts of the leaderboard section, found by `data-stat` inside the results root. */
const PARTS = Object.freeze(['lbSection', 'lbTitle', 'lbTabs', 'lbName', 'lbReroll', 'lbList', 'lbRank', 'lbStatus']);

/**
 * The results screen's top-10 list (all-time and optional daily tab): your name, the rows, your
 * rank, and a loading/error/empty line. Only setName writes the name label, so a 🎲 reroll is
 * never written over.
 */
export class LeaderboardPanel {
  #els = {};
  #tabs = {};
  #labels;
  #view = null;
  #activeTab = 'all';

  /**
   * @param {HTMLElement} root  results panel holding the leaderboard parts
   * @param {{ leaderboardTitle: string, leaderboardLoading: string, leaderboardError: string,
   *   leaderboardRank: (rank: number, total: number) => string, leaderboardKeyboard: string,
   *   rerollName: string, tabAll?: string, tabDaily?: string, dailyTabAll?: string,
   *   dailyTabToday?: string, dailyEmpty?: string }} labels  texts from MESSAGES
   */
  constructor(root, labels) {
    this.#labels = labels;
    PARTS.forEach((name) => { this.#els[name] = root.querySelector(`[data-stat="${name}"]`); });
    this.#els.lbTitle.textContent = labels.leaderboardTitle;
    this.#els.lbReroll.textContent = labels.rerollName;
    this.#initTabs();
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
    this.#view = null;
    this.#clear();
    if (this.#els.lbTabs) this.#els.lbTabs.hidden = true;
    this.#setStatus(this.#labels.leaderboardLoading);
    this.#els.lbRank.hidden = true;
    this.#els.lbSection.hidden = false;
  }

  /**
   * Shows the top rows, highlighting the row of the name the round was played under. When `daily`
   * is provided, shows the All-time / Today tab strip and selects `initialTab`.
   * @param {{ top: {name: string, score: number}[], name: string, rank: number|null,
   *   total: number|null, isKeyboard: boolean,
   *   daily?: { top: {name: string, score: number}[], rank: number|null, total: number|null } | null,
   *   initialTab?: 'all' | 'daily' }} view
   */
  show(view) {
    this.#view = view;
    const hasDaily = Boolean(view.daily);
    if (this.#els.lbTabs) this.#els.lbTabs.hidden = !hasDaily;
    this.#selectTab(hasDaily && view.initialTab === 'daily' ? 'daily' : 'all');
    this.#els.lbSection.hidden = false;
  }

  /** Empties the list and shows the error line. */
  showError() {
    this.#view = null;
    this.#clear();
    if (this.#els.lbTabs) this.#els.lbTabs.hidden = true;
    this.#setStatus(this.#labels.leaderboardError);
    this.#els.lbRank.hidden = true;
    this.#els.lbSection.hidden = false;
  }

  /** Hides the whole leaderboard section (no backend configured). */
  hide() {
    this.#els.lbSection.hidden = true;
  }

  #initTabs() {
    const strip = this.#els.lbTabs;
    if (!strip) return;
    this.#tabs.all = strip.querySelector('[data-tab="all"]');
    this.#tabs.daily = strip.querySelector('[data-tab="daily"]');
    if (this.#tabs.all) this.#tabs.all.textContent = this.#labels.dailyTabAll;
    if (this.#tabs.daily) this.#tabs.daily.textContent = this.#labels.dailyTabToday;
    strip.addEventListener('click', (event) => {
      const tab = event.target.closest?.('[data-tab]')?.dataset.tab;
      if (tab && tab !== this.#activeTab) this.#selectTab(tab);
    });
    strip.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const next = this.#activeTab === 'all' ? 'daily' : 'all';
      this.#selectTab(next);
      this.#tabs[next]?.focus();
    });
  }

  #selectTab(tab) {
    this.#activeTab = tab;
    if (this.#tabs.all) this.#tabs.all.setAttribute('aria-selected', String(tab === 'all'));
    if (this.#tabs.daily) this.#tabs.daily.setAttribute('aria-selected', String(tab === 'daily'));
    if (this.#view) this.#renderActive();
  }

  #renderActive() {
    const view = this.#view;
    const isDaily = this.#activeTab === 'daily' && Boolean(view.daily);
    const board = isDaily ? view.daily : view;
    this.#clear();
    if (isDaily && board.top.length === 0) {
      this.#setStatus(this.#labels.dailyEmpty);
    } else {
      this.#setStatus('');
      board.top.forEach((row) => this.#els.lbList.append(this.#buildRow(row, row.name === view.name)));
    }
    const rankLine = typeof board.rank === 'number' ? this.#labels.leaderboardRank(board.rank, board.total)
      : view.isKeyboard ? this.#labels.leaderboardKeyboard : '';
    this.#els.lbRank.textContent = rankLine;
    this.#els.lbRank.hidden = !rankLine;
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
