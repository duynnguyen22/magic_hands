import { replay } from './hudHelpers.js';

/** Minimum streak before a player's flame badge shows next to their score. */
const FLAME_MIN_STREAK = 2;

/**
 * Markup for one player's half of the Gesture Race board.
 * @param {number} n  0 = left, 1 = right
 * @returns {string}
 */
export function halfHtml(n) {
  return `
  <div class="race-half" data-player="${n}">
    <div class="race-name"></div>
    <div class="race-score-row">
      <div class="race-score" id="race-score-${n}">0</div>
      <span class="race-flame" hidden></span>
    </div>
    <div class="race-target" id="race-target-${n}" hidden>
      <div class="race-target-label"></div>
      <span class="race-target-emoji" id="race-target-emoji-${n}"></span>
      <div class="race-target-gesture"></div>
      <div class="game-bar"><div class="race-bar-fill"></div></div>
    </div>
    <div class="race-next" hidden>
      <span class="next-label"></span><span class="next-emoji"></span><span class="next-gesture"></span>
    </div>
    <div class="race-pops"></div>
  </div>`;
}

/**
 * Queries one half's elements and fills its static labels (player name and "Next" label).
 * @param {HTMLElement} el
 * @param {string} playerLabel
 * @param {string} nextLabel
 */
export function createHalf(el, playerLabel, nextLabel) {
  el.querySelector('.race-name').textContent = playerLabel;
  const next = el.querySelector('.race-next');
  next.querySelector('.next-label').textContent = nextLabel;
  return {
    el,
    score: el.querySelector('.race-score'),
    flame: el.querySelector('.race-flame'),
    target: el.querySelector('.race-target'),
    label: el.querySelector('.race-target-label'),
    emoji: el.querySelector('.race-target-emoji'),
    gesture: el.querySelector('.race-target-gesture'),
    bar: el.querySelector('.race-bar-fill'),
    next,
    nextEmoji: next.querySelector('.next-emoji'),
    nextGesture: next.querySelector('.next-gesture'),
    pops: el.querySelector('.race-pops'),
  };
}

/**
 * Updates a half's target card and replays its pop-in animation.
 * @param {ReturnType<typeof createHalf>} half
 * @param {{ label: string, emoji: string, gesture: string, isBonus: boolean }} target
 */
export function showHalfTarget(half, { label, emoji, gesture, isBonus }) {
  half.label.textContent = label;
  half.emoji.textContent = emoji;
  half.gesture.textContent = gesture;
  half.target.classList.toggle('bonus', isBonus);
  half.target.hidden = false;
  replay(half.target, 'pop');
}

/**
 * Shows or hides a half's "Next up" preview pill.
 * @param {ReturnType<typeof createHalf>} half
 * @param {{ emoji: string, gesture: string, isBonus: boolean } | null} next
 */
export function showHalfNext(half, next) {
  if (!next) {
    half.next.hidden = true;
    return;
  }
  half.nextEmoji.textContent = next.emoji;
  half.nextGesture.textContent = next.gesture;
  half.next.classList.toggle('bonus', Boolean(next.isBonus));
  half.next.hidden = false;
}

/**
 * Updates one half's score, leader tint, flame streak badge and timer bar, touching the DOM only on change.
 * @param {ReturnType<typeof createHalf>} half
 * @param {{ score: string, isLeading: boolean, streak: number, ratio: number }} next
 * @param {{ score: string, leading: boolean, streak: number, ratio: number }} shown
 */
export function renderHalf(half, { score, isLeading, streak, ratio }, shown) {
  if (shown.score !== score) {
    shown.score = score;
    half.score.textContent = score;
  }
  if (shown.leading !== isLeading) {
    shown.leading = isLeading;
    half.score.classList.toggle('leading', isLeading);
  }
  if (shown.streak !== streak) {
    shown.streak = streak;
    const isHot = streak >= FLAME_MIN_STREAK;
    half.flame.hidden = !isHot;
    if (isHot) half.flame.textContent = `🔥${streak}`;
  }
  if (shown.ratio !== ratio) {
    shown.ratio = ratio;
    half.bar.style.transform = `scaleX(${ratio})`;
  }
}
