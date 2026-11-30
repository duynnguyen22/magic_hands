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
import { Sfx } from './audio/Sfx.js';
import { createActionHandler } from './app/createActionHandler.js';
import { MESSAGES } from './app/messages.js';

const CURSOR_COLORS = [0xffd23f, 0x7cf3ff];

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);
const dom = {
  canvas: $('scene'),
  video: $('video'),
  overlay: $('overlay'),
  cam: $('cam'),
  label: $('gesture-label'),
};

/* ---------- Modules ---------- */
const stage = new Stage(dom.canvas);
buildEnvironment(stage);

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
  root: $('start'),
  startButton: $('start-btn'),
  keyboardButton: $('kbd-btn'),
  status: $('status'),
});

const dispatch = createActionHandler({
  stage, items, catalog: ITEM_CATALOG, bursts, hearts, snow, toast, sfx, itemScale: ITEMS.SCALE,
});

/** @type {HandTracker | null} */
let tracker = null;

/* ---------- Start-up ---------- */
startScreen.onStart(async () => {
  startScreen.setBusy(true);
  sfx.unlock();
  try {
    startScreen.setStatus(MESSAGES.askingCamera);
    await startCamera(dom.video);
    dom.cam.classList.add('live');

    startScreen.setStatus(MESSAGES.loadingModel);
    tracker = await HandTracker.create();

    startScreen.hide();
    toast.show(MESSAGES.welcome);
  } catch (err) {
    console.error(err);
    startScreen.setStatus(`😿 ${err.message || err}`);
    startScreen.setBusy(false);
  }
});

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
  cursors.set(result.cursors.map((c) => ({ position: stage.toWorld(c.at), progress: c.progress })));
  dom.label.textContent = result.label;
  result.actions.forEach(dispatch);
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), MAX_FRAME_DT);
  const t = clock.elapsedTime;
  const now = performance.now();

  if (tracker) processHands(now);
  snow.update(dt, t, now);
  items.update(dt, t, snow.wind);
  bursts.update(dt);
  hearts.update(dt, t);
  cursors.update(t);
  stage.render();
}
tick();
