import { test as base, expect } from '@playwright/test';
import { CARD, DECOR, GAME, RACE } from '../src/config.js';
import { fakeBackend } from './fakeBackend.js';
import { gameTime, holdsWithin, installGameClock } from './gameClock.js';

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
 * Game seconds one press gets to show its effect. The same item again within DECOR/CARD.REPLACE_GRACE_S
 * or GAME.HELD_GRACE_S is ignored on purpose (a held pose), and each ignored repeat restarts that grace:
 * so a press that changed nothing waits the longest grace out (+ a margin) before the next one.
 */
const RETRY_AFTER_GAME_S = Math.max(DECOR.REPLACE_GRACE_S, CARD.REPLACE_GRACE_S, GAME.HELD_GRACE_S) + 0.5;
/** The first press can land in a grace; the second can't. One spare. */
const MAX_PRESSES = 3;
/** Game seconds of slack on a timed phase (fly-in, photo capture, results). */
const PHASE_SLACK_S = 3;
/** Rush hits to score before letting the clock run out. */
const RUSH_HITS = 3;
/** composeCard's export size. */
const CARD_WIDTH_PX = 1080;

const test = base.extend({
  /** The page in keyboard play, with the fake backend's log; asserts a clean console afterwards. */
  app: async ({ page, baseURL }, use) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => msg.type() === 'error' && errors.push(`console: ${msg.text()}`));
    const backend = await fakeBackend(page, new URL(baseURL).origin);
    await installGameClock(page);
    // The newbie tour shows once per browser (app/tourFlag): these journeys are for a player who has seen it.
    if (!test.info().title.includes('newbie tour')) await page.addInitScript(() => localStorage.setItem('magicHands.toured', '1'));
    await page.goto('/');
    await page.getByRole('button', { name: 'No camera? Use the keyboard' }).click();
    await expect(page.locator('#start')).toBeHidden();
    await use(backend);
    expect(backend.blocked, 'requests to other hosts').toEqual([]);
    expect(errors, 'console and page errors').toEqual([]);
  },
});

/**
 * Presses a key (again, once a grace is over) until `read` returns something other than `before`.
 * @param {import('@playwright/test').Page} page
 * @param {() => Promise<unknown>} press
 * @param {() => Promise<unknown>} read
 * @param {unknown} before
 */
async function pressUntilChanged(page, press, read, before) {
  for (let i = 0; i < MAX_PRESSES; i++) {
    await press();
    if (await holdsWithin(page, RETRY_AFTER_GAME_S, async () => (await read()) !== before)) return;
  }
  expect(await read(), `unchanged after ${MAX_PRESSES} presses, each ${RETRY_AFTER_GAME_S} game s apart`).not.toBe(before);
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
    await pressUntilChanged(page, () => page.keyboard.press(key), () => hintState(hint), state);
    state = await hintState(hint);
  }
  return filled;
}

test('shows the newbie tour once and replays it with ?', async ({ page, app }) => {
  const popover = page.locator('.driver-popover');
  await expect(popover).toBeVisible(); // first visit: the tour opens by itself
  await expect(popover).toContainText('1 of 4'); // keyboard play has no camera step
  const hint = page.locator('#decor-hint');
  const firstSpot = await hintState(hint);
  await page.keyboard.press('1'); // dropped while the tour is open
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();
  await expect(hint).toBeVisible();
  expect(await hintState(hint), 'a key under the tour must not fill a spot').toBe(firstSpot);
  expect(await page.evaluate(() => localStorage.getItem('magicHands.toured'))).toBe('1');
  await page.keyboard.press('?');
  await expect(popover).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();
  await page.locator('#tour-btn').click();
  for (let step = 1; step < 4; step++) await popover.getByRole('button', { name: /Next/ }).click();
  await popover.getByRole('button', { name: /Got it/ }).click();
  await expect(popover).toBeHidden();
  expect(app.events.filter((e) => e.name === 'tour_finished').map((e) => e.props.completed)).toEqual([false, false, true]);
});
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
  const preview = page.locator('#card-preview');
  const captureS = CARD.CELEBRATE_S + CARD.COUNTDOWN_FROM + PHASE_SLACK_S;
  expect(await holdsWithin(page, captureS, () => preview.isVisible()), 'photo after celebrate + 3-2-1').toBe(true);
  await expect.poll(() => photo.evaluate((img) => img.complete && img.naturalWidth)).toBe(CARD_WIDTH_PX);

  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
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
    await pressUntilChanged(page, () => hitTarget(page), practiceTarget, await practiceTarget());
  }

  const roundStart = await gameTime(page);
  const target = page.locator('#game-target');
  const countdownS = GAME.COUNTDOWN_FROM + PHASE_SLACK_S;
  expect(await holdsWithin(page, countdownS, () => target.isVisible()), 'a target after the 3-2-1').toBe(true);
  for (let hits = 0; hits < RUSH_HITS; hits++) {
    await pressUntilChanged(page, () => hitTarget(page), () => score(page), await score(page));
  }

  const results = page.locator('#game-results');
  const roundLeftS = roundStart + GAME.COUNTDOWN_FROM + GAME.ROUND_S + PHASE_SLACK_S - (await gameTime(page));
  expect(await holdsWithin(page, roundLeftS, () => results.isVisible()), 'results once the round is up').toBe(true);
  expect(Number(await page.locator('#game-score-final').textContent())).toBeGreaterThan(0);
  await expect(page.locator('#game-link')).toHaveValue(/[?&]c=\d+-/);

  const names = app.events.map((e) => e.name);
  expect(names).toEqual(expect.arrayContaining(['practice_done', 'rush_finished']));
  expect(app.rpcs, 'keyboard-assisted rounds stay off the leaderboard').not.toContain('submit_score');

  await page.getByRole('button', { name: 'Back to free play' }).click();
  await expect(results).toBeHidden();
});

test('two keyboard players race to the results', async ({ page, app }) => {
  await page.keyboard.press('v');
  const target = page.locator('#race-target-0');
  expect(await holdsWithin(page, RACE.COUNTDOWN_FROM + PHASE_SLACK_S, () => target.isVisible())).toBe(true);
  const raceStart = await gameTime(page);
  const scoreOf = (p) => async () => Number(await page.locator(`#race-score-${p}`).textContent());
  const keyFor = async () => KEY_FOR_TARGET[(await page.locator('#race-target-emoji-0').textContent()) ?? ''];
  await pressUntilChanged(page, async () => page.keyboard.press(await keyFor()), scoreOf(0), await scoreOf(0)());
  await pressUntilChanged(page, async () => page.keyboard.press(`Shift+${await keyFor()}`), scoreOf(1), await scoreOf(1)());
  // 1–1 when the clock runs out, so the race goes to sudden death; the next hit wins it.
  const divider = page.locator('#race-divider');
  const leftS = raceStart + RACE.ROUND_S + PHASE_SLACK_S - (await gameTime(page));
  expect(await holdsWithin(page, leftS, async () => /\bsudden\b/.test((await divider.getAttribute('class')) ?? ''))).toBe(true);
  const results = page.locator('#race-results');
  await pressUntilChanged(page, async () => page.keyboard.press(`Shift+${await keyFor()}`), () => results.isVisible(), false);
  await expect(page.locator('[data-stat="line"]')).toHaveText(/wins/);
  expect(app.rpcs).not.toContain('submit_score');
  await page.keyboard.press('Escape');
  await expect(results).toBeHidden();
});
