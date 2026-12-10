import { RACE } from '../config.js';
import { formatClock, replay } from './hudHelpers.js';
import { createHalf, halfHtml, renderHalf, showHalfNext, showHalfTarget } from './raceHalf.js';

/** Body class for Gesture Race (rules in race-mode.css hide the legend and the other modes' buttons). */
const RACE_MODE_CLASS = 'race-mode';
/** Players in a race; the board has one half for each. */
const PLAYER_COUNT = 2;

/** The divider sits between the halves and carries the round clock and double-points badge. */
const DIVIDER_HTML = '<div id="race-divider"><span id="race-double" hidden></span><span id="race-time">1:00</span></div>';

const initialHalfCache = () => ({ score: '', leading: false, streak: 0, ratio: -1 });

/**
 * Gesture Race on-screen board: two halves (name, score, flame streak, target card, next-up pill,
 * "+N" pops) around a centre divider with the round clock and double-points badge, plus the
 * Play/Exit HUD button. DOM only; reports clicks.
 */
export class RaceHud {
  #els;
  #labels;
  #halves;
  #shown = {
    time: '', urgent: false, sudden: false, double: false,
    halves: [initialHalfCache(), initialHalfCache()],
  };

  /**
   * @param {{ body: HTMLElement, button: HTMLButtonElement, board: HTMLElement,
   *   labels: { play: string, exit: string, players: readonly string[],
   *     next?: string, double?: string, suddenDeath?: string } }} els
   *   `board` is filled with the two halves and the divider
   */
  constructor({ body, button, board, labels }) {
    board.innerHTML = halfHtml(0) + DIVIDER_HTML + halfHtml(1);
    const nextLabel = labels.next ?? '';
    this.#halves = [...board.querySelectorAll('.race-half')]
      .map((el, n) => createHalf(el, labels.players[n], nextLabel));
    const doubleBadge = board.querySelector('#race-double');
    doubleBadge.textContent = labels.double ?? '';
    this.#els = {
      body, button, board,
      divider: board.querySelector('#race-divider'),
      doubleBadge,
      time: board.querySelector('#race-time'),
    };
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
  showTarget(target) {
    this.#halves.forEach((h) => showHalfTarget(h, target));
  }

  /**
   * Shows or hides the "Next up" preview pill on both halves.
   * @param {{ emoji: string, gesture: string, isBonus: boolean } | null} next
   */
  showNext(next) {
    this.#halves.forEach((h) => showHalfNext(h, next));
  }

  hideTarget() {
    this.#halves.forEach((h) => {
      h.target.hidden = true;
      h.next.hidden = true;
    });
  }

  /**
   * Per-frame refresh from the race's state.
   * @param {{ scores: readonly number[], timeLeftS: number, targetLeftRatio: number,
   *   leader: number | null, streaks?: readonly number[], isDoublePoints?: boolean,
   *   phase?: string }} state  `leader`: index of the player ahead, null on a tie
   */
  render({ scores, timeLeftS, targetLeftRatio, leader, streaks = [], isDoublePoints = false, phase = 'playing' }) {
    this.#renderDivider(timeLeftS, isDoublePoints, phase === 'suddenDeath');
    for (let n = 0; n < PLAYER_COUNT; n++) {
      renderHalf(
        this.#halves[n],
        { score: String(scores[n]), isLeading: leader === n, streak: streaks[n] ?? 0, ratio: targetLeftRatio },
        this.#shown.halves[n],
      );
    }
  }

  /** Replays a short pulse animation on the clock for each final second. @param {number} _second */
  tickClock(_second) {
    replay(this.#els.time, 'tick', []);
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

  #renderDivider(timeLeftS, isDoublePoints, isSudden) {
    const time = isSudden ? (this.#labels.suddenDeath ?? '') : formatClock(timeLeftS);
    if (this.#shown.time !== time) {
      this.#shown.time = time;
      this.#els.time.textContent = time;
    }
    const isUrgent = !isSudden && timeLeftS > 0 && timeLeftS <= RACE.FINAL_S;
    if (this.#shown.urgent !== isUrgent) {
      this.#shown.urgent = isUrgent;
      this.#els.time.classList.toggle('urgent', isUrgent);
    }
    if (this.#shown.sudden !== isSudden) {
      this.#shown.sudden = isSudden;
      this.#els.divider.classList.toggle('sudden', isSudden);
    }
    if (this.#shown.double !== isDoublePoints) {
      this.#shown.double = isDoublePoints;
      this.#els.doubleBadge.hidden = !isDoublePoints;
    }
  }
}
