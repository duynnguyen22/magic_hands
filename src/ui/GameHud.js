/** Body class for Gesture Rush (rules in game-mode.css hide the legend and the card button). */
const GAME_MODE_CLASS = 'game-mode';
/** Seconds per minute, for the round clock. */
const SECONDS_PER_MINUTE = 60;

/** "0:42" from seconds left, rounded up so the clock reads 0:00 only when the round ends. */
const formatClock = (s) => {
  const whole = Math.ceil(s);
  return `${Math.floor(whole / SECONDS_PER_MINUTE)}:${String(whole % SECONDS_PER_MINUTE).padStart(2, '0')}`;
};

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
  <button id="game-skip" type="button" hidden></button>
  <div id="game-pops"></div>`;

/** Target-card animation classes; only one may be set, or the later CSS rule wins over the other. */
const TARGET_ANIMATIONS = Object.freeze(['pop', 'shake']);

/** Restarts a CSS animation class on an element, clearing the other animation classes. */
function replay(el, className) {
  el.classList.remove(...TARGET_ANIMATIONS, className);
  void el.offsetWidth; // force reflow so the animation runs again
  el.classList.add(className);
}

/**
 * Gesture Rush on-screen board: score, multiplier, round clock, the target card with its
 * timer bar, floating "+N" pops, and the Play/Exit HUD button. DOM only; reports clicks.
 */
export class GameHud {
  #els;
  #labels;
  #shown = { score: '', streak: '', time: '' }; // last written text, so frames only touch what changed

  /**
   * @param {{ body: HTMLElement, button: HTMLButtonElement, board: HTMLElement,
   *   labels: { play: string, exit: string, skip: string } }} els  `board` is filled with the stats,
   *   the target card and the practice's Skip button
   */
  constructor({ body, button, board, labels }) {
    board.innerHTML = BOARD_HTML;
    const part = (id) => board.querySelector(`#${id}`);
    this.#els = {
      body, button, board, score: part('game-score'), streak: part('game-streak'), time: part('game-time'),
      target: part('game-target'), label: part('game-target-label'), emoji: part('game-target-emoji'),
      gesture: part('game-target-gesture'), bar: part('game-bar-fill'), pops: part('game-pops'),
      skip: part('game-skip'),
    };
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

  hideTarget() {
    this.#els.target.hidden = true;
  }

  /**
   * Per-frame refresh from the game's state.
   * @param {{ score: number, multiplier: number, timeLeftS: number, targetLeftRatio: number }} state
   */
  render({ score, multiplier, timeLeftS, targetLeftRatio }) {
    this.#write('score', String(score));
    this.#write('streak', `🔥 x${multiplier}`);
    this.#write('time', formatClock(timeLeftS));
    this.#els.streak.classList.toggle('hot', multiplier > 1);
    this.#els.bar.style.transform = `scaleX(${targetLeftRatio})`;
  }

  /** Floats a short text (e.g. "+300") up from the target card. @param {string} text */
  popPoints(text) {
    const el = this.#els.pops.ownerDocument.createElement('span');
    el.className = 'game-pop';
    el.textContent = text;
    el.addEventListener('animationend', () => el.remove(), { once: true });
    this.#els.pops.append(el);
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

  #write(key, text) {
    if (this.#shown[key] === text) return;
    this.#shown[key] = text;
    this.#els[key].textContent = text;
  }
}
