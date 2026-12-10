import { MAX_FRAME_DT } from '../config.js';

/**
 * The main loop: one call per animation frame, in the order AGENTS.md documents. `cardFlow.afterRender`
 * must stay right after `stage.render`: three.js clears the WebGL canvas once the frame is composited,
 * so the card photo has to be read in the same task.
 *
 * @param {object} deps  the per-frame modules main.js built, plus:
 * @param {{ getDelta: () => number, elapsedTime: number }} deps.clock  three.js Clock
 * @param {() => number} deps.now  ms (performance.now)
 * @param {(fn: () => void) => void} deps.requestFrame  requestAnimationFrame
 * @param {number} [deps.maxFrameDt]  longest step the simulation accepts (s)
 * @returns {{ tick: () => void }}
 */
export function createFrameLoop(deps) {
  const { clock, now, requestFrame, maxFrameDt = MAX_FRAME_DT } = deps;
  const { qualityFlow, handInput, coachFlow, demoFlow, decor, card, game, gameHud, race, raceHud, ambientFlow, snow, items } = deps;
  const { bursts, hearts, cursors, cardFlow, decorFlow, stage } = deps;

  function tick() {
    requestFrame(tick);
    const frameS = clock.getDelta();
    qualityFlow.update(frameS); // the real frame time: a slow laptop shows here, not in the capped step
    const dt = Math.min(frameS, maxFrameDt);
    const t = clock.elapsedTime;
    const nowMs = now();
    coachFlow.update(nowMs, handInput.update(nowMs)); // camera frame → Actions, then the coach reads it
    demoFlow.update(dt); // the laptop-only screen's attract loop: an input source, so before the yard's grace clock
    decor.update(dt);
    card.update(dt);
    game.update(dt);
    if (game.isActive) gameHud.render(game); // reads score/clock/timer bar; no time of its own
    race.update(dt);
    if (race.isActive) raceHud.render(race); // both halves' scores, clock and timer bar
    ambientFlow.update(dt, t); // aurora, smoke, shooting stars, twinkle: free play only
    snow.update(dt, t, nowMs);
    items.update(dt, t, snow.wind);
    bursts.update(dt);
    hearts.update(dt, t);
    cursors.update(t);
    cardFlow.update();
    decorFlow.update();
    stage.render();
    cardFlow.afterRender(); // same frame as render: the WebGL canvas is still filled
  }
  return { tick };
}
