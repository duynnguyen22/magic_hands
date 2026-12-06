import { expect } from '@playwright/test';
import { MAX_FRAME_DT } from '../src/config.js';

/**
 * The page's game time, kept the way app/createFrameLoop advances it: each animation frame adds its
 * frame time, capped at MAX_FRAME_DT. Software WebGL on a CI runner can fall below 1 / MAX_FRAME_DT fps,
 * and then every grace, countdown and round runs slower than the wall clock, so the smoke tests wait
 * in game seconds, never in milliseconds.
 */

/** The test page's own global (the app never reads it). */
const CLOCK_KEY = '__e2eGameS';

/**
 * Starts the game clock in every document the page loads. Call before `page.goto`.
 * @param {import('@playwright/test').Page} page
 */
export async function installGameClock(page) {
  await page.addInitScript(({ key, maxDt }) => {
    window[key] = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      window[key] += Math.min((now - last) / 1000, maxDt);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, { key: CLOCK_KEY, maxDt: MAX_FRAME_DT });
}

/** @returns {Promise<number>} game seconds since the page loaded */
export const gameTime = (page) => page.evaluate((key) => window[key], CLOCK_KEY);

/**
 * Polls `check` until it holds or `gameS` seconds of game time pass, however slow the page renders.
 * Only the test's own timeout bounds the wall-clock wait.
 * @param {import('@playwright/test').Page} page
 * @param {number} gameS
 * @param {() => Promise<unknown>} check
 * @returns {Promise<boolean>} whether `check` held
 */
export async function holdsWithin(page, gameS, check) {
  const end = (await gameTime(page)) + gameS;
  let holds = false;
  await expect
    .poll(async () => (holds = Boolean(await check())) || (await gameTime(page)) > end, { timeout: 0 })
    .toBe(true);
  return holds;
}
