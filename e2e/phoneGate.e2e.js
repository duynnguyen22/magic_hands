import { test, expect } from '@playwright/test';
import { AttractDemo } from '../src/decor/AttractDemo.js';
import { fakeBackend } from './fakeBackend.js';
import { holdsWithin, installGameClock } from './gameClock.js';

/**
 * Phone smoke test: a touch-only device gets the laptop-only screen, the yard builds itself behind it
 * (no key, no click), and "Try anyway" hands over to the normal start screen with an empty yard.
 */

/** A touch-only phone: no mouse or trackpad, so `(any-pointer: fine)` is false and the gate shows. */
test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 0.4 });

/** Game seconds of slack on top of one demo loop (fly-in of the last piece, toast). */
const SLACK_S = 3;
/** Game seconds for the hint to return to the first spot once the demo has stopped and the yard melted. */
const HINT_BACK_S = 5;

test('a phone sees the yard build itself behind the gate, and Try anyway opens the start screen', async ({ page, baseURL }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => msg.type() === 'error' && errors.push(`console: ${msg.text()}`));
  // Chromium on Android has navigator.share; make the share button's absence deterministic.
  await page.addInitScript(() => {
    delete Navigator.prototype.share;
    delete Navigator.prototype.canShare;
  });
  const backend = await fakeBackend(page, new URL(baseURL).origin);
  await installGameClock(page);
  await page.goto('/');

  await expect(page.locator('#phone-gate')).toBeVisible();
  await expect(page.locator('#start')).toBeHidden(); // visibility: hidden while body.phone-gated
  await expect(page.locator('#phone-gate-share')).toBeHidden();

  const toast = page.locator('#toast');
  const built = await holdsWithin(page, new AttractDemo().cycleS + SLACK_S, async () =>
    ((await toast.textContent()) ?? '').includes('Yard complete'));
  expect(built, 'the yard builds itself behind the gate without any input').toBe(true);

  await page.getByRole('button', { name: 'Try anyway on this device' }).click();
  await expect(page.locator('#phone-gate')).toBeHidden();
  await expect(page.locator('#start')).toBeVisible();
  const hintKey = page.locator('#decor-hint kbd');
  const hintBack = await holdsWithin(page, HINT_BACK_S, async () => (await hintKey.textContent()) === '1');
  expect(hintBack, 'the next-spot hint is back on the tree (key 1)').toBe(true);

  const names = backend.events.map((e) => e.name);
  expect(names).toEqual(expect.arrayContaining(['page_opened', 'phone_gated', 'gate_try_anyway']));
  expect(names).not.toContain('camera_started');
  expect(backend.blocked, 'requests to other hosts').toEqual([]);
  expect(errors, 'console and page errors').toEqual([]);
});
