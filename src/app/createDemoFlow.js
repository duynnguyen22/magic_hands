/**
 * The attract loop on the frame loop: while running, sends the demo's Actions through the normal
 * dispatch, so the yard builds itself exactly as gestures would build it. Starts on the laptop-only
 * screen only; stopping it empties the yard for real play.
 *
 * @param {object} deps
 * @param {Pick<import('../decor/AttractDemo.js').AttractDemo, 'update' | 'reset'>} deps.demo
 * @param {(action: import('../types.js').Action) => void} deps.dispatch  createActionHandler's (lazy in main.js)
 * @param {Pick<import('../decor/DecorScene.js').DecorScene, 'reset'>} deps.decor
 * @param {Pick<import('../items/ItemManager.js').ItemManager, 'meltAll'>} deps.items
 * @returns {{ readonly isRunning: boolean, start: () => void, stop: () => void, update: (dt: number) => void }}
 */
export function createDemoFlow({ demo, dispatch, decor, items }) {
  let running = false;
  return {
    get isRunning() {
      return running;
    },
    start() {
      demo.reset(); // a second start just restarts the loop
      running = true;
    },
    stop() {
      if (!running) return; // a laptop never started it: nothing to melt
      running = false;
      demo.reset();
      items.meltAll();
      decor.reset(); // the yard is empty before the start screen shows
    },
    update(dt) {
      if (!running) return;
      for (const action of demo.update(dt)) dispatch(action);
    },
  };
}
