import { GAME } from '../config.js';
import { formatClock, replay } from './hudHelpers.js';

/** Body class for Gesture Rush (rules in game-mode.css hide the legend and the card button). */
const GAME_MODE_CLASS = 'game-mode';

/** The board's inner markup; ids are styled in game-mode.css. */
const BOARD_HTML = `
  <div class="game-stats">
    <span id="game-score">0</span><span id="game-streak">🔥 x1</span><span id="game-time">1:00</span>
  </div>
  <div id="game-target" hidden>
    <div id="game-target-label"></div>
    <span id="game-target-emoji"></span>
    <div id="game-target-gesture"></div>
    <div class="game-bar"><div id="game-bar-fill"></div></div>
  </div>
  <div id="game-next" hidden>
    <span class="next-label"></span><span class="next-emoji"></span><span class="next-gesture"></span>
  </div>
  <button id="game-skip" type="button" hidden></button>
  <div id="game-pops"></div>`;

/**
 * Gesture Rush on-screen board: score, multiplier, round clock, the target card with its
 * timer bar, floating "+N" pops, and the Play/Exit HUD button. DOM only; reports clicks.
 */
export class GameHud {
  #els;
  #labels;
  #shown = { score: '', streak: '', time: '', urgent: false }; // last written state, so frames only touch what changed

  /**
   * @param {{ body: HTMLElement, button: HTMLButtonElement, board: HTMLElement,
   *   labels: { play: string, exit: string, skip: string, next?: string } }} els  `board` is filled with the stats,
   *   the target card, the next-up pill and the practice's Skip button
   */
  constructor({ body, button, board, labels }) {
    board.innerHTML = BOARD_HTML;
    const part = (id) => board.querySelector(`#${id}`);
    const next = part('game-next');
    this.#els = {
      body, button, board, score: part('game-score'), streak: part('game-streak'), time: part('game-time'),
      target: part('game-target'), label: part('game-target-label'), emoji: part('game-target-emoji'),
      gesture: part('game-target-gesture'), bar: part('game-bar-fill'), pops: part('game-pops'),
      skip: part('game-skip'), next,
      nextEmoji: next.querySelector('.next-emoji'), nextGesture: next.querySelector('.next-gesture'),
    };
    next.querySelector('.next-label').textContent = labels.next ?? '';
    this.#els.skip.textContent = labels.skip;
    this.#labels = labels;
  }

  /** @param {boolean} active a game (countdown, round or results) is on */
  setActive(active) {
    this.#els.body.classList.toggle(GAME_MODE_CLASS, active);
    this.#els.button.textContent = active ? this.#labels.exit : this.#labels.play;
  }

  /** @param {boolean} visible score/clock board */
  showBoard(visible) {
    this.#els.board.hidden = !visible;
    // Hiding cancels the "+N" animations, so their animationend never comes: drop them here
    // or they would replay when the board shows again.
    if (!visible) this.#els.pops.replaceChildren();
  }

  /** Practice: no score, clock or timer bar, and a Skip button. @param {boolean} on */
  setPractice(on) {
    this.#els.board.classList.toggle('practice', on);
    this.#els.skip.hidden = !on;
  }

  /**
   * @param {{ label: string, emoji: string, gesture: string, isBonus: boolean }} target
   */
  showTarget({ label, emoji, gesture, isBonus }) {
    const { target } = this.#els;
    this.#els.label.textContent = label;
    this.#els.emoji.textContent = emoji;
    this.#els.gesture.textContent = gesture;
    target.classList.toggle('bonus', isBonus);
    target.hidden = false;
    replay(target, 'pop');
  }

  /**
   * Shows or hides the "Next up" preview pill under the target card.
   * @param {{ emoji: string, gesture: string, isBonus: boolean } | null} next
   */
  showNext(next) {
    const { next: pill, nextEmoji, nextGesture } = this.#els;
    if (!next) {
      pill.hidden = true;
      return;
    }
    nextEmoji.textContent = next.emoji;
    nextGesture.textContent = next.gesture;
    pill.classList.toggle('bonus', Boolean(next.isBonus));
    pill.hidden = false;
  }

  hideTarget() {
    this.#els.target.hidden = true;
    this.#els.next.hidden = true;
  }

  /**
   * Per-frame refresh from the game's state.
   * @param {{ score: number, multiplier: number, timeLeftS: number, targetLeftRatio: number }} state
   */
  render({ score, multiplier, timeLeftS, targetLeftRatio }) {
    this.#write('score', String(score));
    this.#write('streak', `🔥 x${multiplier}`);
    this.#write('time', formatClock(timeLeftS));
    const isUrgent = timeLeftS > 0 && timeLeftS <= GAME.FINAL_S;
    if (this.#shown.urgent !== isUrgent) {
      this.#shown.urgent = isUrgent;
      this.#els.time.classList.toggle('urgent', isUrgent);
    }
    this.#els.streak.classList.toggle('hot', multiplier > 1);
    this.#els.bar.style.transform = `scaleX(${targetLeftRatio})`;
  }

  /** Replays a short pulse animation on the clock for each final second. @param {number} _second */
  tickClock(_second) {
    replay(this.#els.time, 'tick', []);
  }

  /** Replays a gold flare on the streak badge and floats a combo label up from the board. @param {string} text */
  tierUp(text) {
    replay(this.#els.streak, 'tier', []);
    this.#spawnPop(text, 'game-pop tier-pop');
  }

  /** Floats a short text (e.g. "+300") up from the target card. @param {string} text */
  popPoints(text) {
    this.#spawnPop(text, 'game-pop');
  }

  /** Shakes the target card (wrong gesture or timeout). */
  shake() {
    replay(this.#els.target, 'shake');
  }

  /** @param {() => void} fn */
  onButton(fn) {
    this.#els.button.addEventListener('click', fn);
  }

  /** @param {() => void} fn  the practice's Skip button */
  onSkip(fn) {
    this.#els.skip.addEventListener('click', fn);
  }

  #spawnPop(text, className) {
    const el = this.#els.pops.ownerDocument.createElement('span');
    el.className = className;
    el.textContent = text;
    el.addEventListener('animationend', () => el.remove(), { once: true });
    this.#els.pops.append(el);
  }

  #write(key, text) {
    if (this.#shown[key] === text) return;
    this.#shown[key] = text;
    this.#els[key].textContent = text;
  }
}
