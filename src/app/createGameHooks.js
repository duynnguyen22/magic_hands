import { EVENTS, FLOW } from '../config.js';
import { MESSAGES } from './messages.js';
import { BONUS_SOUNDS, describeNext, describeTarget, popItem } from './targetFeedback.js';
import { pick } from '../utils/math.js';
import { replay } from '../ui/hudHelpers.js';
import { recordScore } from './bestScore.js';
import { markPracticed as markPracticedInStorage } from './practiceFlag.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};
/** Does nothing: the default for an optional hook nobody wired. */
const NOOP = () => {};
/** The canvas's shake when a long streak breaks (game-mode.css). */
const STREAK_SHAKE = 'streak-shake';
/** Results without challenge links (the default when none are wired). */
const NO_CHALLENGE = () => ({ link: '', challengeLine: '' });

/**
 * Builds the RushGame hooks: how the app shows game events (HUD, results, 3D items, sound).
 * Decides nothing itself; RushGame says what happened.
 *
 * @param {object} deps
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {import('../ui/Countdown.js').Countdown} deps.countdown
 * @param {import('../ui/GameHud.js').GameHud} deps.hud
 * @param {import('../ui/GameResults.js').GameResults} deps.results
 * @param {(score: number) => { best: number, isNewBest: boolean }} [deps.record]  saves the best score
 * @param {(stats: import('../game/rushTypes.js').RushStats) => { link: string, challengeLine: string }}
 *   [deps.describeChallenge]  the round as a challenge link, and who won against a friend
 * @param {(stats: import('../game/rushTypes.js').RushStats) => unknown} [deps.onRoundEnd]  the round just
 *   finished, after the results show (the leaderboard); not awaited, and a rejection is logged
 * @param {() => void} [deps.markPracticed]  remembers the practice is done
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]  funnel events: practice, a finished round
 * @param {(lostStreak: number) => void} [deps.onStreakBreak]  a streak of at least FLOW.BREAK_MIN_STREAK just broke
 *   (the backdrop's aurora cuts out)
 * @param {HTMLElement} [deps.shakeTarget]  the canvas that shakes when such a streak breaks
 * @returns {import('../game/rushTypes.js').RushHooks}
 */
export function createGameHooks(deps) {
  const { hud, sfx, toast, countdown, results, record = recordScore, describeChallenge = NO_CHALLENGE } = deps;
  const { track = NO_TRACK, markPracticed = markPracticedInStorage, onRoundEnd = NOOP, onStreakBreak = NOOP } = deps;
  const breakStreak = (lostStreak) => {
    if (lostStreak < FLOW.BREAK_MIN_STREAK) return;
    onStreakBreak(lostStreak);
    if (deps.shakeTarget) replay(deps.shakeTarget, STREAK_SHAKE, [STREAK_SHAKE]);
  };
  return {
    onPhase(phase) {
      hud.setActive(phase !== 'off');
      hud.showBoard(phase === 'practice' || phase === 'countdown' || phase === 'playing');
      hud.setPractice(phase === 'practice');
      if (phase !== 'playing') hud.hideTarget();
      if (phase !== 'results') results.hide();
      if (phase === 'practice' || phase === 'countdown') deps.items.meltAll(); // a clean stage
      if (phase === 'practice') toast.show(MESSAGES.practiceStart);
      if (phase === 'playing') toast.show(MESSAGES.gameGo);
      if (phase !== 'countdown') countdown.hide();
    },
    onPractice({ target, step, total }) {
      hud.showTarget({ ...describeTarget(target, deps.catalog), label: MESSAGES.practiceLabel(step, total) });
    },
    onPracticeHit({ target, at }) {
      hud.popPoints(MESSAGES.practiceHit);
      popItem(deps, target.item, at);
    },
    onPracticeEnd({ skipped }) {
      markPracticed();
      track(EVENTS.PRACTICE_DONE, { skipped });
    },
    onCountdown(n) {
      countdown.show(n);
      sfx.play('beep');
    },
    onTarget({ target, upcoming }) {
      hud.showTarget(describeTarget(target, deps.catalog));
      hud.showNext(describeNext(upcoming, deps.catalog));
    },
    onHit(e) {
      hud.popPoints(`+${e.points}`);
      // An item hit climbs a pentatonic step per hit in a row, so a streak sounds like one.
      if (e.target.kind === 'item') {
        popItem(deps, e.target.item, e.at, undefined, { isSilent: true });
        sfx.play('streakHit', { streak: e.streak });
      } else sfx.play(BONUS_SOUNDS[e.target.kind]);
      if (e.isTierUp) {
        hud.tierUp(MESSAGES.gameTierUp(e.multiplier));
        sfx.play('tierUp', { multiplier: e.multiplier });
      }
    },
    onWrong({ lostStreak = 0 }) {
      hud.shake();
      toast.show(pick(MESSAGES.gameWrong));
      sfx.play('boop');
      breakStreak(lostStreak);
    },
    onTimeout({ target, lostStreak = 0 }) {
      hud.shake();
      if (!target.isBonus) toast.show(pick(MESSAGES.gameTimeout));
      breakStreak(lostStreak);
    },
    onFinalSecond(second) {
      hud.tickClock(second);
      sfx.play('tick', { second });
    },
    onEnd(stats) {
      const { best, isNewBest } = record(stats.score);
      results.show({ ...stats, best, isNewBest, ...describeChallenge(stats) });
      // Not awaited: the board loads beside the results. The leaderboard never rejects on network trouble,
      // so a rejection here is a UI bug; log it rather than leave an unhandled rejection.
      Promise.resolve(onRoundEnd(stats)).catch((err) => console.error('Round-end hook failed', err));
      sfx.play(isNewBest ? 'cheer' : 'beep');
      track(EVENTS.RUSH_FINISHED, { score: stats.score, hits: stats.hits });
    },
  };
}
