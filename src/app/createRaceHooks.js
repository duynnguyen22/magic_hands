import { EVENTS, MEDIAPIPE, RACE } from '../config.js';
import { MESSAGES } from './messages.js';
import { showCameraView } from './cameraView.js';
import { BONUS_SOUNDS, describeNext, describeTarget, popItem } from './targetFeedback.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};
/** Hand counts the tracker is asked for: four during a race, the usual two otherwise. */
const DEFAULT_NUM_HANDS = Object.freeze({ race: MEDIAPIPE.RACE_NUM_HANDS, solo: MEDIAPIPE.NUM_HANDS });

/**
 * Builds the RaceGame hooks: how the app shows race events (split HUD, full-screen camera,
 * four-hand tracking, 3D items, sound). Decides nothing itself; RaceGame says what happened.
 *
 * @param {object} deps
 * @param {import('../scene/Stage.js').Stage} deps.stage
 * @param {import('../items/ItemManager.js').ItemManager} deps.items
 * @param {typeof import('../items/catalog.js').ITEM_CATALOG} deps.catalog
 * @param {import('../effects/ParticleBursts.js').ParticleBursts} deps.bursts
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {import('../ui/Countdown.js').Countdown} deps.countdown
 * @param {import('../ui/RaceHud.js').RaceHud} deps.hud
 * @param {import('../ui/RaceResults.js').RaceResults} deps.results
 * @param {import('three').Object3D} deps.backdrop  hidden while the camera fills the screen
 * @param {HTMLVideoElement} deps.bgVideo  the full-screen camera
 * @param {() => import('../gestures/HandTracker.js').HandTracker | null} deps.getTracker  null in keyboard play
 * @param {{ race: number, solo: number }} [deps.numHands]  hands to track during / outside a race
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]  funnel events: a finished race
 * @returns {import('../game/raceTypes.js').RaceHooks}
 */
export function createRaceHooks(deps) {
  const { hud, sfx, toast, countdown, results, track = NO_TRACK, numHands = DEFAULT_NUM_HANDS } = deps;
  let wasOff = true; // per-instance: the phase before this one, to act on the off <-> on edges only
  return {
    onPhase(phase) {
      applyPhase(deps, phase, numHands, wasOff);
      wasOff = phase === 'off';
    },
    onCountdown(n) {
      countdown.show(n);
      sfx.play('beep');
    },
    onTarget({ target, upcoming }) {
      hud.showTarget(describeTarget(target, deps.catalog));
      hud.showNext(describeNext(upcoming, deps.catalog));
    },
    onHit({ player, target, points, streakBonus = 0, streak = 1, at }) {
      hud.popPoints(player, `+${points}`);
      if (target.kind === 'item') {
        popItem(deps, target.item, at, RACE.ITEM_LIFETIME_S, { isSilent: true });
        sfx.play('streakHit', { streak });
      } else sfx.play(BONUS_SOUNDS[target.kind]);
      if (streakBonus > 0) {
        hud.popPoints(player, MESSAGES.raceStreakPop(streakBonus));
        sfx.play('tierUp', { multiplier: 2 });
      }
    },
    onFinalSecond(second) {
      hud.tickClock(second);
      sfx.play('tick', { second });
    },
    onDoublePoints() {
      toast.show(MESSAGES.raceDoublePoints);
      sfx.play('tierUp', { multiplier: 3 });
    },
    onWrong({ player }) {
      hud.shake(player);
      sfx.play('boop');
    },
    onTimeout() {
      hud.shake(0);
      hud.shake(1);
    },
    onEnd({ scores, winner }) {
      const line = winner === null ? MESSAGES.raceTie : MESSAGES.raceWin(MESSAGES.racePlayers[winner]);
      results.show({ scores, line });
      sfx.play('cheer');
      track(EVENTS.RACE_FINISHED, { scores });
    },
  };
}

/** Asks the tracker for a hand count; a null tracker (keyboard play) is fine. */
function setHands(tracker, count) {
  tracker?.setNumHands(count)?.catch((err) => console.error('Could not change the hand count', err));
}

/** Shows or hides everything a phase changes; `wasOff` says whether the race was off a phase ago. */
function applyPhase(deps, phase, numHands, wasOff) {
  const { hud, toast, countdown, results } = deps;
  const isOff = phase === 'off';
  hud.setActive(!isOff);
  const isLive = phase === 'playing' || phase === 'suddenDeath';
  hud.showBoard(phase === 'countdown' || isLive);
  if (!isLive) hud.hideTarget();
  if (phase !== 'results') results.hide();
  if (phase !== 'countdown') countdown.hide();
  showCameraView(deps, !isOff);
  if (isOff !== wasOff) setHands(deps.getTracker(), isOff ? numHands.solo : numHands.race);
  if (phase === 'countdown') deps.items.meltAll(); // a clean stage
  if (phase === 'playing') toast.show(MESSAGES.raceGo);
  if (phase === 'suddenDeath') toast.show(MESSAGES.raceSuddenDeath);
}
