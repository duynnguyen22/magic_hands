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
import { AmbientSky } from './effects/AmbientSky.js';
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
import { PhoneGate } from './ui/PhoneGate.js';
import { Sfx } from './audio/Sfx.js';
import { CardMode } from './card/CardMode.js';
import { CARD_TEMPLATES } from './card/templates.js';
import { RushGame } from './game/RushGame.js';
import { readChallenge } from './game/challenge.js';
import { DecorScene } from './decor/DecorScene.js';
import { DECOR_SPOTS } from './decor/decorLayout.js';
import { SpotHint } from './ui/SpotHint.js';
import { createActionHandler } from './app/createActionHandler.js';
import { createCardHooks } from './app/createCardHooks.js';
import { createDecorHooks } from './app/createDecorHooks.js';
import { createDecorFlow } from './app/createDecorFlow.js';
import { createAmbientFlow } from './app/ambientMode.js';
import { DecorPlacement } from './app/DecorPlacement.js';
import { createCardFlow } from './app/createCardFlow.js';
import { createGameHooks } from './app/createGameHooks.js';
import { createChallengeFlow } from './app/createChallengeFlow.js';
import { shouldGatePhone } from './app/deviceGate.js';
import { CardExport } from './app/CardExport.js';
import { createStartup } from './app/createStartup.js';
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
const { backdrop, twinkleTime, chimneyTop } = buildEnvironment(stage);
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
  gameButton: $('start-game-btn'), keyboardButton: $('kbd-btn'), status: $('status'), challenge: $('start-challenge'),
});

/* ---------- Card Mode ---------- */
const cardOverlay = new CardOverlay({ root: $('card-overlay'), frameCanvas: $('card-frame'), hint: $('card-hint') });
const picker = new LayoutPicker($('layout-picker'), CARD_TEMPLATES, { cancelButton: $('layout-cancel') });
const countdown = new Countdown({ number: $('countdown-number'), flash: $('flash') });
const preview = new CardPreview({
  root: $('card-preview'), image: $('card-preview-image'), nameInput: $('card-name'),
  download: $('card-download'), retake: $('card-retake'), newCard: $('card-new'),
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
const challengeFlow = createChallengeFlow({
  challenge: readChallenge(location.search), pageUrl: location.href, startScreen, results, toast,
  clipboard: navigator.clipboard,
  phoneGate: new PhoneGate({
    root: $('phone-gate'), line: $('phone-gate-line'), link: $('phone-gate-link'), copyButton: $('phone-gate-copy'),
    emailLink: $('phone-gate-email'), playAnywayButton: $('phone-gate-anyway'),
  }),
  gatePhone: shouldGatePhone({ hasFinePointer: matchMedia('(any-pointer: fine)').matches, isOverridden: false }),
});
const game = new RushGame({
  hooks: createGameHooks({
    stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, countdown, hud: gameHud, results,
    describeChallenge: challengeFlow.describe,
  }),
});

/* ---------- Free play: the yard scene ---------- */
const placement = new DecorPlacement({ stage, catalog: ITEM_CATALOG, spots: DECOR_SPOTS });
const decor = new DecorScene({
  hooks: createDecorHooks({ items, catalog: ITEM_CATALOG, spots: DECOR_SPOTS, placement, bursts, toast, sfx, stage }),
});
const decorFlow = createDecorFlow({
  decor, placement, hint: new SpotHint($('decor-hint')),
  isFreePlay: () => card.phase === 'off' && !game.isActive, hasCamera: () => Boolean(dom.bgVideo.srcObject),
});
const ambientFlow = createAmbientFlow({ ambient: new AmbientSky(backdrop, { twinkleTime, chimneyTop }), card, game });

const dispatch = createActionHandler({
  stage, items, bursts, hearts, snow, toast, sfx, decor,
  card, game, openPicker: cardFlow.openPicker, closePicker: cardFlow.closePicker,
  challengeSeed: challengeFlow.challengeSeed,
});
gameHud.onButton(() => dispatch({ type: game.isActive ? 'gameExit' : 'gameStart' }));
results.onPlayAgain(() => dispatch({ type: 'gameStart' }));
results.onBack(() => dispatch({ type: 'gameExit' }));
hud.onCardButton(() => dispatch({ type: card.phase === 'off' ? 'cardStart' : 'cardExit' }));
hud.onHideMe(() => dispatch({ type: 'toggleHideMe' }));
window.addEventListener('resize', () => cardFlow.resize());

/* ---------- Start-up ---------- */
const startup = createStartup({
  startScreen, toast, sfx, dom, startCamera, createTracker: () => HandTracker.create(), dispatch,
});
window.addEventListener('keydown', () => sfx.unlock());
bindKeyboard(window, dispatch);

/* ---------- Main loop ---------- */
const clock = new Clock();
function processHands(tracker, now) {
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
  const tracker = startup.getTracker();
  if (tracker) processHands(tracker, now);
  decor.update(dt);
  card.update(dt);
  game.update(dt);
  if (game.isActive) gameHud.render(game); // reads score/clock/timer bar; no time of its own
  ambientFlow.update(dt, t); // aurora, smoke, shooting stars, twinkle: free play only
  snow.update(dt, t, now);
  items.update(dt, t, snow.wind);
  bursts.update(dt);
  hearts.update(dt, t);
  cursors.update(t);
  cardFlow.update();
  decorFlow.update();
  stage.render();
  cardFlow.afterRender(); // same frame as render: the WebGL canvas is still filled
}
tick();
