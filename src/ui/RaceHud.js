import { formatClock, replay } from './hudHelpers.js';

/** Body class for Gesture Race (rules in race-mode.css hide the legend and the other modes' buttons). */
const RACE_MODE_CLASS = 'race-mode';
/** Players in a race; the board has one half for each. */
const PLAYER_COUNT = 2;

/** One player's half: name, score, the shared target card (own copy), timer bar and pop anchor. */
const halfHtml = (n) => `
  <div class="race-half" data-player="${n}">
    <div class="race-name"></div>
    <div class="race-score" id="race-score-${n}">0</div>
    <div class="race-target" id="race-target-${n}" hidden>
      <div class="race-target-label"></div>
      <span class="race-target-emoji" id="race-target-emoji-${n}"></span>
      <div class="race-target-gesture"></div>
      <div class="game-bar"><div class="race-bar-fill"></div></div>
    </div>
    <div class="race-pops"></div>
  </div>`;

/** The divider sits between the halves and carries the round clock. */
const DIVIDER_HTML = '<div id="race-divider"><span id="race-time">1:00</span></div>';

/**
 * Gesture Race on-screen board: two halves (name, score, target card, "+N" pops) around a
 * centre divider with the round clock, plus the Play/Exit HUD button. DOM only; reports clicks.
 */
export class RaceHud {
  #els;
  #labels;
  #halves;
  #shown = { time: '', scores: ['', ''] }; // last written text, so frames only touch what changed

  /**
   * @param {{ body: HTMLElement, button: HTMLButtonElement, board: HTMLElement,
   *   labels: { play: string, exit: string, players: readonly string[] } }} els  `board` is filled
   *   with the two halves and the divider
   */
  constructor({ body, button, board, labels }) {
    board.innerHTML = halfHtml(0) + DIVIDER_HTML + halfHtml(1);
    const half = (el) => ({
      el,
      score: el.querySelector('.race-score'),
      target: el.querySelector('.race-target'),
      label: el.querySelector('.race-target-label'),
      emoji: el.querySelector('.race-target-emoji'),
      gesture: el.querySelector('.race-target-gesture'),
      bar: el.querySelector('.race-bar-fill'),
      pops: el.querySelector('.race-pops'),
    });
    this.#halves = [...board.querySelectorAll('.race-half')].map(half);
    this.#halves.forEach((h, n) => { h.el.querySelector('.race-name').textContent = labels.players[n]; });
    this.#els = { body, button, board, time: board.querySelector('#race-time') };
    this.#labels = labels;
  }

  /** @param {boolean} active a race (countdown, round or results) is on */
  setActive(active) {
    this.#els.body.classList.toggle(RACE_MODE_CLASS, active);
    this.#els.button.textContent = active ? this.#labels.exit : this.#labels.play;
  }

  /** @param {boolean} visible the split board */
  showBoard(visible) {
    this.#els.board.hidden = !visible;
    // Hiding cancels the "+N" animations, so their animationend never comes: drop them here.
    if (!visible) this.#halves.forEach((h) => h.pops.replaceChildren());
  }

  /**
   * Shows the one shared target on both halves.
   * @param {{ label: string, emoji: string, gesture: string, isBonus: boolean }} target
   */
  showTarget({ label, emoji, gesture, isBonus }) {
    this.#halves.forEach((h) => {
      h.label.textContent = label;
      h.emoji.textContent = emoji;
      h.gesture.textContent = gesture;
      h.target.classList.toggle('bonus', isBonus);
      h.target.hidden = false;
      replay(h.target, 'pop');
    });
  }

  hideTarget() {
    this.#halves.forEach((h) => { h.target.hidden = true; });
  }

  /**
   * Per-frame refresh from the race's state.
   * @param {{ scores: readonly number[], timeLeftS: number, targetLeftRatio: number,
   *   leader: number | null }} state  `leader`: index of the player ahead, null on a tie
   */
  render({ scores, timeLeftS, targetLeftRatio, leader }) {
    const time = formatClock(timeLeftS);
    if (this.#shown.time !== time) {
      this.#shown.time = time;
      this.#els.time.textContent = time;
    }
    for (let n = 0; n < PLAYER_COUNT; n++) {
      const text = String(scores[n]);
      const half = this.#halves[n];
      if (this.#shown.scores[n] !== text) {
        this.#shown.scores[n] = text;
        half.score.textContent = text;
      }
      half.score.classList.toggle('leading', leader === n);
      half.bar.style.transform = `scaleX(${targetLeftRatio})`;
    }
  }

  /**
   * Floats a short text (e.g. "+300") up from one half's target card.
   * @param {number} player 0 = left, 1 = right
   * @param {string} text
   */
  popPoints(player, text) {
    const { pops } = this.#halves[player];
    const el = pops.ownerDocument.createElement('span');
    el.className = 'race-pop';
    el.textContent = text;
    el.addEventListener('animationend', () => el.remove(), { once: true });
    pops.append(el);
  }

  /** Shakes one half's target card (that player's wrong gesture). @param {number} player */
  shake(player) {
    replay(this.#halves[player].target, 'shake');
  }

  /** @param {() => void} fn */
  onButton(fn) {
    this.#els.button.addEventListener('click', fn);
  }
}
