import { EVENTS } from '../config.js';
import { MESSAGES } from './messages.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};

/**
 * Start-screen wiring: camera + hand model on Start (or straight into a mode), or
 * keyboard-only play. The tracker is created here and read by the frame loop. Counts the funnel's
 * first steps: the page opened, then a camera that started or failed, or keyboard-only play.
 *
 * @param {object} deps
 * @param {import('../ui/StartScreen.js').StartScreen} deps.startScreen
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {import('../audio/Sfx.js').Sfx} deps.sfx
 * @param {{ video: HTMLVideoElement, bgVideo: HTMLVideoElement, cam: HTMLElement }} deps.dom
 * @param {(video: HTMLVideoElement) => Promise<MediaStream>} deps.startCamera
 * @param {(opts: { onProgress: (ratio: number) => void }) => Promise<import('../gestures/HandTracker.js').HandTracker>}
 *   deps.createTracker  loads the hand model, reporting the download's progress
 * @param {(action: import('../types.js').Action) => void} deps.dispatch
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]  funnel events
 * @param {() => void} [deps.onFreePlay]  free play just began (plain Start or keyboard-only; not a mode shortcut)
 * @returns {{ getTracker: () => import('../gestures/HandTracker.js').HandTracker | null,
 *   isKeyboardOnly: () => boolean }}  `isKeyboardOnly`: true after keyboard play was chosen, until a camera starts
 */
export function createStartup({ startScreen, toast, sfx, dom, startCamera, createTracker, dispatch, track = NO_TRACK, onFreePlay = () => {} }) {
  /** @type {import('../gestures/HandTracker.js').HandTracker | null} */
  let tracker = null;
  let isKeyboardOnly = false;

  /** Camera + hand model. @returns {Promise<boolean>} false when it failed (the start screen says why) */
  async function startMagic() {
    startScreen.setBusy(true);
    sfx.unlock();
    try {
      startScreen.setStatus(MESSAGES.askingCamera);
      const stream = await startCamera(dom.video);
      dom.cam.classList.add('live');
      dom.bgVideo.srcObject = stream; // same stream, shown full-screen behind the card

      startScreen.setStatus(MESSAGES.loadingModel);
      const onProgress = (ratio) => startScreen.setStatus(MESSAGES.loadingModelProgress(Math.round(ratio * 100)));
      tracker = await createTracker({ onProgress });
      track(EVENTS.CAMERA_STARTED);

      isKeyboardOnly = false;
      startScreen.hide();
      toast.show(MESSAGES.welcome);
      return true;
    } catch (err) {
      console.error(err);
      track(EVENTS.CAMERA_FAILED, { reason: err?.name || 'Error' }); // the name only: messages can carry details
      startScreen.setStatus(`😿 ${err.message || err}`);
      startScreen.setBusy(false);
      return false;
    }
  }

  /** Start-screen shortcut: camera and model first, then straight into a mode. */
  const startThen = (type) => async () => {
    if (await startMagic()) dispatch({ type });
  };

  startScreen.onStart(async () => {
    if (await startMagic()) onFreePlay();
  });
  startScreen.onStartCard(startThen('cardStart'));
  startScreen.onStartGame(startThen('gameStart'));
  startScreen.onStartDaily(startThen('gameDaily'));
  startScreen.onStartRace(startThen('raceStart'));
  startScreen.onKeyboardOnly(() => {
    isKeyboardOnly = true;
    track(EVENTS.KEYBOARD_ONLY);
    sfx.unlock();
    startScreen.hide();
    toast.show(MESSAGES.keyboardWelcome);
    onFreePlay();
  });

  track(EVENTS.PAGE_OPENED);
  return { getTracker: () => tracker, isKeyboardOnly: () => isKeyboardOnly };
}
