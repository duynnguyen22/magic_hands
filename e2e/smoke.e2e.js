import { test as base, expect } from '@playwright/test';
import { fakeBackend } from './fakeBackend.js';

/**
 * Smoke tests: a keyboard player builds the yard, makes a card and plays a Rush round on the
 * production build. Each test fails on any console error, page error or request to another host.
 */

/** Target emoji on the Rush card → the key that hits it (input/keyboard.js, items/catalog.js, messages.js). */
const KEY_FOR_TARGET = Object.freeze({
  '🎄': '1', '⛄': '2', '🎁': '3', '🍬': '4', '⭐': '5', '🎅': '6', '🫶': '7', '👋': 'b',
});
/** More presses than any yard or card has spots: a loop that never finishes is a failure, not a hang. */
const MAX_SPOTS = 12;
/**
 * How long one press gets to show its effect before it is pressed again. The same item again within
 * DECOR/CARD.REPLACE_GRACE_S or GAME.HELD_GRACE_S is ignored on purpose (a held pose), and that grace
 * runs on game time, which a slow software-rendered frame rate stretches: so retry, don't sleep.
 * Each ignored repeat restarts that grace, so the gap between presses must be longer than it (2 s),
 * and below 1 / MAX_FRAME_DT fps game time runs slower than the wall clock: so the gaps grow.
 */
const PRESS_SETTLE_MS = Object.freeze([2500, 5000, 10_000]);
/** Rush hits to score before letting the clock run out. */
const RUSH_HITS = 3;
/** The round's countdown + 60 s of game time, which runs slow at a software-rendered frame rate. */
const ROUND_TIMEOUT_MS = 150_000;
/** composeCard's export size. */
const CARD_WIDTH_PX = 1080;

const test = base.extend({
  /** The page in keyboard play, with the fake backend's log; asserts a clean console afterwards. */
  app: async ({ page, baseURL }, use) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => msg.type() === 'error' && errors.push(`console: ${msg.text()}`));
    const backend = await fakeBackend(page, new URL(baseURL).origin);
    await page.goto('/');
    await page.getByRole('button', { name: 'No camera? Use the keyboard' }).click();
    await expect(page.locator('#start')).toBeHidden();
    await use(backend);
    expect(backend.blocked, 'requests to other hosts').toEqual([]);
    expect(errors, 'console and page errors').toEqual([]);
  },
});

/**
 * Presses a key (again, while it is ignored) until `read` returns something other than `before`.
 * @param {() => Promise<unknown>} press
 * @param {() => Promise<unknown>} read
 * @param {unknown} before
 */
async function pressUntilChanged(press, read, before) {
  const last = PRESS_SETTLE_MS.length - 1;
  for (const [i, settleMs] of PRESS_SETTLE_MS.entries()) {
    await press();
    const poll = expect.poll(read, { timeout: settleMs }).not.toBe(before);
    if (i === last) return poll; // the last try's failure is the test's
    if (await poll.then(() => true, () => false)) return;
  }
}

/** Where a spot hint is and which key it shows; 'done' once it is hidden. */
const hintState = (hint) => hint.evaluate((el) => (el.hidden ? 'done' : `${el.style.left},${el.style.top},${el.textContent}`));

/**
 * Presses the key each next-spot hint shows until the hint goes away. Waits for the hint to move
 * after each press, so a spot that refuses its item fails here.
 * @returns {Promise<number>} spots filled
 */
async function fillSpots(page, hint) {
  let filled = 0;
  for (let state = await hintState(hint); state !== 'done'; filled++) {
    expect(filled, 'more spots than any layout has').toBeLessThan(MAX_SPOTS);
    const key = await hint.locator('kbd').textContent();
    await pressUntilChanged(() => page.keyboard.press(key), () => hintState(hint), state);
    state = await hintState(hint);
  }
  return filled;
}

test('builds the whole yard with the keyboard', async ({ page, app }) => {
  const hint = page.locator('#decor-hint');
  await expect(hint).toBeVisible();
  expect(await fillSpots(page, hint)).toBe(8); // decor/decorLayout.js DECOR_SPOTS
  await expect(page.locator('#toast')).toContainText('Yard complete');
  expect(app.events.map((e) => e.name)).toEqual(expect.arrayContaining(['page_opened', 'keyboard_only']));
});

test('makes a card and shows the finished photo', async ({ page, app }) => {
  await page.keyboard.press('c');
  await page.locator('.layout-btn').first().click();
  const hint = page.locator('#card-hint');
  await expect(hint).toBeVisible();
  expect(await fillSpots(page, hint)).toBeGreaterThan(0);

  // Celebrate, 3-2-1, capture: the photo is read from the WebGL canvas right after a render.
  const photo = page.locator('#card-preview-image');
  await expect(page.locator('#card-preview')).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => photo.evaluate((img) => img.complete && img.naturalWidth)).toBe(CARD_WIDTH_PX);

  await page.keyboard.press('Escape');
  await expect(page.locator('#card-preview')).toBeHidden();
});

/** Presses the key for the Rush target on show. @returns {Promise<string>} the target's emoji */
async function hitTarget(page) {
  const emoji = (await page.locator('#game-target-emoji').textContent()) ?? '';
  expect(KEY_FOR_TARGET, `a key for target ${emoji}`).toHaveProperty([emoji]);
  await page.keyboard.press(KEY_FOR_TARGET[emoji]);
  return emoji;
}

/** The round's score as a number. */
const score = async (page) => Number(await page.locator('#game-score').textContent());

test('plays a Gesture Rush round to the results', async ({ page, app }) => {
  await page.keyboard.press('g');

  // A browser's first round starts with untimed practice targets.
  const skip = page.locator('#game-skip');
  await expect(skip).toBeVisible();
  const practiceTarget = async () => ((await skip.isVisible()) ? page.locator('#game-target-emoji').textContent() : 'done');
  for (let i = 0; await skip.isVisible(); i++) {
    expect(i, 'more practice targets than GAME.PRACTICE_ITEMS').toBeLessThan(MAX_SPOTS);
    await pressUntilChanged(() => hitTarget(page), practiceTarget, await practiceTarget());
  }

  for (let hits = 0; hits < RUSH_HITS; hits++) {
    await expect(page.locator('#game-target')).toBeVisible({ timeout: 10_000 }); // after the 3-2-1
    await pressUntilChanged(() => hitTarget(page), () => score(page), await score(page));
  }

  const results = page.locator('#game-results');
  await expect(results).toBeVisible({ timeout: ROUND_TIMEOUT_MS });
  expect(Number(await page.locator('#game-score-final').textContent())).toBeGreaterThan(0);
  await expect(page.locator('#game-link')).toHaveValue(/[?&]c=\d+-/);

  const names = app.events.map((e) => e.name);
  expect(names).toEqual(expect.arrayContaining(['practice_done', 'rush_finished']));
  expect(app.rpcs, 'keyboard-assisted rounds stay off the leaderboard').not.toContain('submit_score');

  await page.getByRole('button', { name: 'Back to free play' }).click();
  await expect(results).toBeHidden();
});
