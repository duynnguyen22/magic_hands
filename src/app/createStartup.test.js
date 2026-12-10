import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { MESSAGES } from './messages.js';
import { createStartup } from './createStartup.js';

/** Fake start screen and camera; returns the start-screen handlers and the recorded events. */
function setup({ startCamera = vi.fn(async () => ({})), createTracker = vi.fn(async () => ({})), onFreePlay } = {}) {
  const handlers = {};
  const startScreen = {
    onStart: (fn) => { handlers.start = fn; }, onStartCard: (fn) => { handlers.card = fn; },
    onStartGame: (fn) => { handlers.game = fn; }, onStartRace: (fn) => { handlers.race = fn; },
    onStartDaily: (fn) => { handlers.daily = fn; },
    onKeyboardOnly: (fn) => { handlers.keyboard = fn; },
    setStatus: vi.fn(), setBusy: vi.fn(), hide: vi.fn(),
  };
  const track = vi.fn();
  const dispatch = vi.fn();
  const startup = createStartup({
    startScreen, toast: { show: vi.fn() }, sfx: { unlock: vi.fn() },
    dom: { video: {}, bgVideo: {}, cam: { classList: { add: vi.fn() } } },
    startCamera, createTracker, dispatch, track, onFreePlay,
  });
  return { handlers, track, startScreen, startup, dispatch };
}

describe('createStartup: funnel events', () => {
  it('counts the page as opened', () => {
    expect(setup().track).toHaveBeenCalledWith(EVENTS.PAGE_OPENED);
  });

  it('counts a camera that started with the hand model loaded', async () => {
    const { handlers, track } = setup();
    await handlers.start();
    expect(track).toHaveBeenCalledWith(EVENTS.CAMERA_STARTED);
  });

  it('counts a camera that failed, by error name only', async () => {
    const denied = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handlers, track } = setup({ startCamera: vi.fn(async () => { throw denied; }) });
    await handlers.start();
    expect(track).toHaveBeenCalledWith(EVENTS.CAMERA_FAILED, { reason: 'NotAllowedError' });
    expect(track).not.toHaveBeenCalledWith(EVENTS.CAMERA_STARTED);
  });

  it('counts keyboard-only play', () => {
    const { handlers, track } = setup();
    handlers.keyboard();
    expect(track).toHaveBeenCalledWith(EVENTS.KEYBOARD_ONLY);
  });
});

describe('createStartup: Gesture Race button', () => {
  it('starts the camera, then dispatches raceStart', async () => {
    const { handlers, dispatch, startScreen } = setup();
    await handlers.race();
    expect(startScreen.hide).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith({ type: 'raceStart' });
  });

  it('does not start a race when the camera failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handlers, dispatch } = setup({ startCamera: vi.fn(async () => { throw new Error('no'); }) });
    await handlers.race();
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('createStartup: load progress', () => {
  it('shows how much of the hand model has downloaded', async () => {
    const createTracker = vi.fn(async ({ onProgress }) => {
      onProgress(0.456);
      onProgress(1);
      return {};
    });
    const { handlers, startScreen } = setup({ createTracker });
    await handlers.start();
    expect(startScreen.setStatus).toHaveBeenCalledWith(MESSAGES.loadingModelProgress(46));
    expect(startScreen.setStatus).toHaveBeenCalledWith(MESSAGES.loadingModelProgress(100));
  });
});

describe('createStartup: keyboard-only flag', () => {
  it('is false at first, true after the keyboard button', () => {
    const { handlers, startup } = setup();
    expect(startup.isKeyboardOnly()).toBe(false);
    handlers.keyboard();
    expect(startup.isKeyboardOnly()).toBe(true);
  });

  it('turns false again once a camera starts', async () => {
    const { handlers, startup } = setup();
    handlers.keyboard();
    await handlers.start();
    expect(startup.isKeyboardOnly()).toBe(false);
  });

  it('stays true when the camera fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handlers, startup } = setup({ startCamera: vi.fn(async () => { throw new Error('no'); }) });
    handlers.keyboard();
    await handlers.start();
    expect(startup.isKeyboardOnly()).toBe(true);
  });
});
describe('createStartup: free play begins', () => {
  it('calls onFreePlay after Start the magic and after keyboard-only', async () => {
    const onFreePlay = vi.fn();
    const { handlers, startScreen } = setup({ onFreePlay });
    await handlers.start();
    expect(onFreePlay).toHaveBeenCalledTimes(1);
    expect(startScreen.hide).toHaveBeenCalledTimes(1); // after the start screen is gone
    handlers.keyboard();
    expect(onFreePlay).toHaveBeenCalledTimes(2);
  });
  it('does not call onFreePlay on the card / game / daily / race shortcuts, nor when the camera fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const onFreePlay = vi.fn();
    const { handlers } = setup({ onFreePlay });
    for (const mode of ['card', 'game', 'daily', 'race']) await handlers[mode]();
    const failed = setup({ onFreePlay, startCamera: vi.fn(async () => { throw new Error('no'); }) });
    await failed.handlers.start();
    expect(onFreePlay).not.toHaveBeenCalled();
  });
});
