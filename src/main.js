/**
 * Composition root: the ONLY place that creates modules and wires them
 * together. Everything else receives its collaborators through constructors.
 */
import { Clock } from 'three';
import './style.css';

import { ITEMS, MAX_FRAME_DT } from './config.js';
import { Stage } from './scene/Stage.js';
import { buildEnvironment } from './scene/environment.js';
import { ItemManager } from './items/ItemManager.js';
import { ITEM_CATALOG } from './items/catalog.js';
import { Snowfall } from './effects/Snowfall.js';
import { ParticleBursts } from './effects/ParticleBursts.js';
import { HeartShower } from './effects/HeartShower.js';
import { HandCursors } from './effects/HandCursors.js';
import { HandTracker } from './gestures/HandTracker.js';
import { GestureInterpreter } from './gestures/GestureInterpreter.js';
import { startCamera } from './input/camera.js';
import { bindKeyboard } from './input/keyboard.js';
import { Toast } from './ui/Toast.js';
import { StartScreen } from './ui/StartScreen.js';
import { HandOverlay } from './ui/HandOverlay.js';
import { CardOverlay } from './ui/CardOverlay.js';
import { LayoutPicker } from './ui/LayoutPicker.js';
import { Countdown } from './ui/Countdown.js';
import { CardPreview } from './ui/CardPreview.js';
import { CardHud } from './ui/CardHud.js';
import { GameHud } from './ui/GameHud.js';
import { GameResults } from './ui/GameResults.js';
import { Sfx } from './audio/Sfx.js';
import { CardMode } from './card/CardMode.js';
import { CARD_TEMPLATES } from './card/templates.js';
import { RushGame } from './game/RushGame.js';
import { createActionHandler } from './app/createActionHandler.js';
import { createCardHooks } from './app/createCardHooks.js';
import { createCardFlow } from './app/createCardFlow.js';
import { createGameHooks } from './app/createGameHooks.js';
import { CardExport } from './app/CardExport.js';
import { MESSAGES } from './app/messages.js';

const CURSOR_COLORS = [0xffd23f, 0x7cf3ff];

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);
const dom = {
  canvas: $('scene'),
  video: $('video'),
  bgVideo: $('bg-video'),
  overlay: $('overlay'),
  cam: $('cam'),
  label: $('gesture-label'),
};

/* ---------- Modules ---------- */
const stage = new Stage(dom.canvas);
const backdrop = buildEnvironment(stage);

const snow = new Snowfall(stage.scene);
const bursts = new ParticleBursts(stage.scene);
const hearts = new HeartShower(stage, { scale: ITEMS.SCALE });
const cursors = new HandCursors(stage.scene, CURSOR_COLORS);
const items = new ItemManager({ stage });

const toast = new Toast($('toast'));
const sfx = new Sfx();
const overlay = new HandOverlay(dom.overlay, dom.video);
const interpreter = new GestureInterpreter();
const startScreen = new StartScreen({
  root: $('start'), startButton: $('start-btn'), cardButton: $('start-card-btn'),
  gameButton: $('start-game-btn'), keyboardButton: $('kbd-btn'), status: $('status'),
});

/* ---------- Card Mode ---------- */
const cardOverlay = new CardOverlay({ root: $('card-overlay'), frameCanvas: $('card-frame'), hint: $('card-hint') });
const picker = new LayoutPicker($('layout-picker'), CARD_TEMPLATES, { cancelButton: $('layout-cancel') });
const countdown = new Countdown({ number: $('countdown-number'), flash: $('flash') });
const preview = new CardPreview({
  root: $('card-preview'), image: $('card-preview-image'), nameInput: $('card-name'),
  share: $('card-share'), download: $('card-download'), retake: $('card-retake'), newCard: $('card-new'),
});
const hud = new CardHud({
  body: document.body, cardButton: $('card-btn'), hideMeButton: $('hideme-btn'),
  labels: { make: MESSAGES.makeCardButton, exit: MESSAGES.exitCardButton },
});
const exporter = new CardExport({ preview, overlay: cardOverlay, toast, getTemplate: () => card.template });
const card = new CardMode({
  hasCamera: () => Boolean(dom.bgVideo.srcObject),
  hooks: createCardHooks({
    stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, overlay: cardOverlay, countdown, preview, hud,
    backdrop, bgVideo: dom.bgVideo, requestCapture: () => cardFlow.requestCapture(), getCard: () => card,
  }),
});
const cardFlow = createCardFlow({
  card, stage, overlay: cardOverlay, picker, preview, exporter, countdown, toast, sfx,
  bgVideo: dom.bgVideo, fonts: document.fonts,
});

/* ---------- Gesture Rush ---------- */
const gameHud = new GameHud({
  body: document.body, button: $('game-btn'), board: $('game-hud'),
  labels: { play: MESSAGES.playGameButton, exit: MESSAGES.exitGameButton },
});
const results = new GameResults($('game-results'));
const game = new RushGame({
  hooks: createGameHooks({ stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, countdown, hud: gameHud, results }),
});

const dispatch = createActionHandler({
  stage, items, catalog: ITEM_CATALOG, bursts, hearts, snow, toast, sfx, itemScale: ITEMS.SCALE,
  card, game, openPicker: cardFlow.openPicker, closePicker: cardFlow.closePicker,
});
gameHud.onButton(() => dispatch({ type: game.isActive ? 'gameExit' : 'gameStart' }));
results.onPlayAgain(() => dispatch({ type: 'gameStart' }));
results.onBack(() => dispatch({ type: 'gameExit' }));
hud.onCardButton(() => dispatch({ type: card.phase === 'off' ? 'cardStart' : 'cardExit' }));
hud.onHideMe(() => dispatch({ type: 'toggleHideMe' }));
window.addEventListener('resize', () => cardFlow.resize());

/** @type {HandTracker | null} */
let tracker = null;

/* ---------- Start-up ---------- */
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
    tracker = await HandTracker.create();

    startScreen.hide();
    toast.show(MESSAGES.welcome);
    return true;
  } catch (err) {
    console.error(err);
    startScreen.setStatus(`😿 ${err.message || err}`);
    startScreen.setBusy(false);
    return false;
  }
}

startScreen.onStart(startMagic);
/** Start-screen shortcut: camera and model first, then straight into a mode. */
const startThen = (type) => async () => {
  if (await startMagic()) dispatch({ type });
};
startScreen.onStartCard(startThen('cardStart'));
startScreen.onStartGame(startThen('gameStart'));

startScreen.onKeyboardOnly(() => {
  sfx.unlock();
  startScreen.hide();
  toast.show(MESSAGES.keyboardWelcome);
});

window.addEventListener('keydown', () => sfx.unlock());
bindKeyboard(window, dispatch);

/* ---------- Main loop ---------- */
const clock = new Clock();

function processHands(now) {
  const frame = tracker.detect(dom.video, now);
  if (!frame) return;
  overlay.draw(frame);
  const result = interpreter.update(frame, now);
  // From card complete until the preview closes, poses must not spawn anything or show up in the photo.
  const shownCursors = card.showsCursors ? result.cursors : [];
  cursors.set(shownCursors.map((c) => ({ position: stage.toWorld(c.at), progress: c.progress })));
  dom.label.textContent = result.label;
  // The layout picker is a dialog: poses made while reading it must not fill the card behind it.
  if (card.acceptsGestures && !picker.isOpen) result.actions.forEach(dispatch);
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), MAX_FRAME_DT);
  const t = clock.elapsedTime;
  const now = performance.now();

  if (tracker) processHands(now);
  card.update(dt);
  game.update(dt);
  if (game.isActive) gameHud.render(game); // reads score/clock/timer bar; no time of its own
  snow.update(dt, t, now);
  items.update(dt, t, snow.wind);
  bursts.update(dt);
  hearts.update(dt, t);
  cursors.update(t);
  cardFlow.update();
  stage.render();
  cardFlow.afterRender(); // same frame as render: the WebGL canvas is still filled
}
tick();
