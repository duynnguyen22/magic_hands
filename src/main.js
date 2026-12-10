/**
 * Composition root: creates modules and wires them together (app/createCardSetup and app/createRaceSetup
 * build Card Mode and the race from elements passed in). Everything else receives its collaborators.
 */
import { Clock } from 'three';
import './style.css';
import { ITEMS } from './config.js';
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
import { Toast, StartScreen, HandOverlay, Countdown, GameHud, GameResults, PhoneGate, SpotHint, CoachHint, Tour } from './ui/index.js';
import { Sfx } from './audio/Sfx.js';
import { RushGame } from './game/RushGame.js';
import { readChallenge } from './game/challenge.js';
import { DecorScene } from './decor/DecorScene.js';
import { DECOR_SPOTS } from './decor/decorLayout.js';
import { AttractDemo } from './decor/AttractDemo.js';
import { createActionHandler } from './app/createActionHandler.js';
import { createDecorHooks } from './app/createDecorHooks.js';
import { createDecorFlow } from './app/createDecorFlow.js';
import { createDemoFlow } from './app/createDemoFlow.js';
import { createAmbientFlow } from './app/ambientMode.js';
import { DecorPlacement } from './app/DecorPlacement.js';
import { createCardSetup } from './app/createCardSetup.js';
import { createGameHooks } from './app/createGameHooks.js';
import { createRaceSetup } from './app/createRaceSetup.js';
import { createChallengeFlow } from './app/createChallengeFlow.js';
import { shouldGatePhone } from './app/deviceGate.js';
import { createStartup } from './app/createStartup.js';
import { createHandInput } from './app/createHandInput.js';
import { createEventLog } from './net/createEventLog.js';
import { createErrorReport } from './app/createErrorReport.js';
import { bindErrorReport } from './app/bindErrorReport.js';
import { createLeaderboard } from './net/createLeaderboard.js';
import { createLeaderboardFlow } from './app/createLeaderboardFlow.js';
import { createRatingFlow } from './app/createRatingFlow.js';
import { createKeyRoundTracker } from './app/createKeyRoundTracker.js';
import { createPlayerNameStore } from './app/playerName.js';
import { createFrameLoop } from './app/createFrameLoop.js';
import { createCoachFlow } from './app/createCoachFlow.js';
import { createTourFlow } from './app/createTourFlow.js';
import { HandCoach } from './gestures/HandCoach.js';
import { createLightMeter } from './input/lightMeter.js';
import { hasPracticed } from './app/practiceFlag.js';
import { QualityGovernor } from './app/QualityGovernor.js';
import { createQualityFlow } from './app/createQualityFlow.js';
import { MESSAGES } from './app/messages.js';

// Slots 0-1 are a solo player's two hands (yellow, cyan); a race gives player 0 slots 0 and 2, player 1 slots 1 and 3.
const CURSOR_COLORS = [0xffd23f, 0x7cf3ff, 0xffd23f, 0x7cf3ff];

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);
const dom = { canvas: $('scene'), video: $('video'), bgVideo: $('bg-video'), overlay: $('overlay'), cam: $('cam'), label: $('gesture-label') };

/* ---------- Modules ---------- */
const env = import.meta.env;
const envName = env.VITE_VERCEL_ENV ?? env.MODE, sendFetch = (...args) => fetch(...args);
const supabase = { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_PUBLISHABLE_KEY };
const events = createEventLog({ ...supabase, session: crypto.randomUUID(), baseProps: { env: envName }, fetch: sendFetch });
bindErrorReport(window, dom.canvas, createErrorReport({ track: events.track }));
const leaderboard = createLeaderboard({ ...supabase, env: envName, fetch: sendFetch });
const playerName = createPlayerNameStore();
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
  gameButton: $('start-game-btn'), dailyButton: $('start-daily-btn'), raceButton: $('start-race-btn'), keyboardButton: $('kbd-btn'), status: $('status'), challenge: $('start-challenge'),
});

/* ---------- Card Mode ---------- */
const countdown = new Countdown({ number: $('countdown-number'), flash: $('flash') });
const { card, cardFlow, picker } = createCardSetup({
  els: {
    body: document.body, overlay: $('card-overlay'), frameCanvas: $('card-frame'), hint: $('card-hint'),
    picker: $('layout-picker'), pickerCancel: $('layout-cancel'), preview: $('card-preview'), previewImage: $('card-preview-image'),
    nameInput: $('card-name'), download: $('card-download'), downloadStrip: $('card-strip-download'), retake: $('card-retake'), newCard: $('card-new'),
    cardButton: $('card-btn'), hideMeButton: $('hideme-btn'),
  },
  dispatch: (action) => dispatch(action), // built below
  hooks: { stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, countdown, backdrop, bgVideo: dom.bgVideo,
    shakeTarget: dom.canvas, fonts: document.fonts },
});

/* ---------- Free play: the yard scene and, on the laptop-only screen, its attract loop ---------- */
// Made before createChallengeFlow, which starts the demo at once on a gated phone; dispatch is built below.
const placement = new DecorPlacement({ stage, catalog: ITEM_CATALOG, spots: DECOR_SPOTS });
const decor = new DecorScene({
  hooks: createDecorHooks({ items, catalog: ITEM_CATALOG, spots: DECOR_SPOTS, placement, bursts, toast, sfx, stage }),
});
const demoFlow = createDemoFlow({ demo: new AttractDemo(), dispatch: (action) => dispatch(action), decor, items });

/* ---------- Gesture Rush ---------- */
const gameHud = new GameHud({
  body: document.body, button: $('game-btn'), board: $('game-hud'),
  labels: { play: MESSAGES.playGameButton, exit: MESSAGES.exitGameButton, skip: MESSAGES.skipPracticeButton, next: MESSAGES.nextLabel },
});
const results = new GameResults($('game-results'), MESSAGES); // reads only its leaderboard and rating texts
results.setName(playerName.get());
const challengeFlow = createChallengeFlow({
  challenge: readChallenge(location.search), pageUrl: location.href, startScreen, results, toast,
  clipboard: navigator.clipboard, track: events.track, getName: playerName.get, demo: demoFlow, nav: navigator,
  phoneGate: new PhoneGate({
    body: document.body, root: $('phone-gate'), line: $('phone-gate-line'), link: $('phone-gate-link'),
    copyButton: $('phone-gate-copy'), shareButton: $('phone-gate-share'), emailLink: $('phone-gate-email'),
    playAnywayButton: $('phone-gate-anyway'),
  }),
  gatePhone: shouldGatePhone({ hasFinePointer: matchMedia('(any-pointer: fine)').matches, isOverridden: false }),
});
const game = new RushGame({
  hooks: createGameHooks({
    stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, countdown, hud: gameHud, results,
    describeChallenge: challengeFlow.describe, track: events.track, shakeTarget: dom.canvas, onStreakBreak: () => ambientFlow.breakFlow(),
    onRoundEnd: (stats) => { ratingFlow.onRoundEnd(); return leaderboardFlow.onRoundEnd(stats); },
  }),
});

/* ---------- Gesture Race ---------- */
const { race, raceHud, interpreters } = createRaceSetup({
  els: { body: document.body, button: $('race-btn'), board: $('race-hud'), results: $('race-results') },
  dispatch: (action) => dispatch(action), // built below
  hooks: { stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, countdown, backdrop, bgVideo: dom.bgVideo,
    getTracker: () => startup.getTracker(), track: events.track },
});

/* ---------- Free play: hint and backdrop ---------- */
const decorFlow = createDecorFlow({
  decor, placement, hint: new SpotHint($('decor-hint')), hasCamera: () => Boolean(dom.bgVideo.srcObject),
  // no next-spot hint over the self-building yard either
  isFreePlay: () => card.phase === 'off' && !game.isActive && !race.isActive && !demoFlow.isRunning,
});
const ambientFlow = createAmbientFlow({ ambient: new AmbientSky(backdrop, { twinkleTime, chimneyTop }), snow, card, game, race });

/* ---------- Newbie tour: once per browser after the start screen, ? / ❓ to replay ---------- */
const tourFlow = createTourFlow({
  tour: new Tour({ labels: MESSAGES.tour, onClose: (result) => tourFlow.onClose(result) }), button: $('tour-btn'),
  dispatch: (action) => dispatch(action), isKeyboardOnly: () => startup.isKeyboardOnly(), track: events.track,
  canStart: () => (Boolean(startup.getTracker()) || startup.isKeyboardOnly()) && !picker.isOpen && !demoFlow.isRunning,
});
const dispatch = createActionHandler({
  stage, items, bursts, hearts, snow, toast, sfx, decor,
  card, game, race, openPicker: cardFlow.openPicker, closePicker: cardFlow.closePicker,
  challengeSeed: challengeFlow.challengeSeed, needsPractice: () => !hasPracticed(), tour: tourFlow,
});
gameHud.onButton(() => dispatch({ type: game.isActive ? 'gameExit' : 'gameStart' }));
results.onPlayAgain(() => dispatch({ type: 'gameStart' }));
results.onPlayDaily(() => dispatch({ type: 'gameDaily' }));
gameHud.onSkip(() => dispatch({ type: 'gameSkipPractice' }));
results.onBack(() => dispatch({ type: 'gameExit' }));
window.addEventListener('resize', () => cardFlow.resize());

/* ---------- Start-up ---------- */
const startup = createStartup({
  startScreen, toast, sfx, dom, startCamera, createTracker: (opts) => HandTracker.create(opts), dispatch, track: events.track,
  onFreePlay: () => tourFlow.onFreePlay(),
});
const keys = createKeyRoundTracker({ game }); // a round a key helped never posts to the board
const leaderboardFlow = createLeaderboardFlow({
  leaderboard, results, getName: playerName.get, rerollName: playerName.reroll, relink: challengeFlow.relink,
  isKeyboardOnly: () => startup.isKeyboardOnly() || keys.usedKeys(),
});
const ratingFlow = createRatingFlow({ results, track: events.track });
window.addEventListener('keydown', () => sfx.unlock());
bindKeyboard(window, (action) => { keys.note(action); dispatch(action); });

/* ---------- Main loop ---------- */
const handInput = createHandInput({
  video: dom.video, overlay, interpreter, interpreters, race, cursors, stage, card, picker, label: dom.label, dispatch, events,
  getTracker: startup.getTracker,
});
const lightMeter = createLightMeter({ video: dom.video, canvas: document.createElement('canvas') });
const coachFlow = createCoachFlow({
  coach: new HandCoach(), hint: new CoachHint($('coach-hint')), getTracker: startup.getTracker, track: events.track, lightMeter,
  isPaused: () => tourFlow.isOpen,
});
const qualityFlow = createQualityFlow({ governor: new QualityGovernor(), stage, snow, handInput, track: events.track });
createFrameLoop({
  clock: new Clock(), now: () => performance.now(), requestFrame: (fn) => requestAnimationFrame(fn),
  qualityFlow, handInput, coachFlow, demoFlow, decor, card, game, gameHud, race, raceHud, ambientFlow, snow, items, bursts, hearts, cursors,
  cardFlow, decorFlow, stage,
}).tick();
