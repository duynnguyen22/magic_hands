# Newbie Screen Tour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A once-per-browser spotlight tour of the free-play screen (cheat sheet, camera, mode buttons), replayable with a ❓ button or the `?` key, built on driver.js.

**Architecture:** `ui/Tour.js` is the only file that imports driver.js (adapter, like HandTracker). Pure `app/tourSteps.js` builds the step list; `app/createTourFlow.js` wires the flag, the start after the start screen, the replay button and the funnel event. A `tourStart` Action goes through `createActionHandler`, which also drops every Action while the tour is open; `createCoachFlow` pauses while it is open.

**Tech Stack:** driver.js 1.14.0 (MIT, pinned), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-newbie-tour-design.md`

## Global Constraints

- Files ≤ 200 lines, functions ≤ 40 lines; `main.js` is at 191 lines today: add at most 8 lines there.
- All user text in `app/messages.js` (`MESSAGES.tour`); tuning in `config.js` only.
- driver.js pinned exactly (`"driver.js": "1.14.0"`), reason in the commit body; imported only by `src/ui/Tour.js`.
- No tour while Card Mode, Rush or the race is on, and none on the phone gate.
- `npm run check` green after every task; `npm run test:e2e` green at the end.

## Review Focus

1. Blocked localStorage: the tour shows once per page load and never loops (`whenBlocked: true`) — Task 2 test.
2. A hand in view during the tour: no spawn, no coach hint the instant the tour closes — Task 4 and Task 5 tests.
3. Start screen shortcuts (Make a card / Rush / Daily / Play together) go straight into a mode: no tour then — Task 5 test.
4. `?` pressed mid-game or mid-card: nothing happens — Task 4 test.
5. Esc on the first step counts as a skip (`completed: false`, flag still set) — Task 3 test.

---

### Task 1: driver.js adapter

**Files:**
- Modify: `package.json` (dependencies)
- Create: `src/ui/Tour.js`, `src/tour.css`
- Modify: `src/style.css` (import), `src/ui/index.js` (re-export)

**Interfaces:**
- Produces: `class Tour { constructor({ labels: { next, prev, done }, onClose }) ; get isOpen(): boolean ; start(steps: TourStep[]): void }` where `TourStep = { element: string, title: string, text: string }` and `onClose({ step: number, completed: boolean })` fires once per run (`step` = 0-based index reached, `completed` = Done clicked).

- [ ] **Step 1: Install** `npm install --save-exact driver.js@1.14.0`; confirm `package.json` shows `"driver.js": "1.14.0"`.
- [ ] **Step 2: Read the API** in `node_modules/driver.js/dist/driver.d.ts`: confirm `driver(config)`, `drive()`, `destroy()`, `isActive()`, `getActiveIndex()`, `hasNextStep()`, `moveNext()`, config `steps[].popover.{title,description}`, `showProgress`, `nextBtnText`/`prevBtnText`/`doneBtnText`, `onNextClick`, `onDestroyed`. Adjust Step 3 if a name differs.
- [ ] **Step 3: Write `Tour`** in `src/ui/Tour.js`: `import { driver } from 'driver.js'; import 'driver.js/dist/driver.css';`. `start(steps)` builds a fresh driver with `showProgress: true`, `popoverClass: 'mh-tour'`, the three button labels, `onNextClick` that sets `completed = true` when `!hasNextStep()` then calls `moveNext()`, and `onDestroyed` that calls `onClose({ step: lastActiveIndex, completed })` (read the index in `onHighlightStarted`, since `getActiveIndex()` is undefined after destroy). `isOpen` = `this.#driver?.isActive() ?? false`. No DOM ids; JSDoc on the class and both members.
- [ ] **Step 4: Style** `src/tour.css` (`.mh-tour.driver-popover`): background `rgba(10, 20, 40, 0.94)`, `2px solid #ffd23f` border, white text, `font-family: inherit`, radius 18px; buttons in the HUD pill look. Add `@import './tour.css'; /* Newbie tour: driver.js popover */` to `src/style.css`. Export `Tour` from `src/ui/index.js`.
- [ ] **Step 5: Verify** `npm run check` → tests pass, build succeeds.
- [ ] **Step 6: Commit** `git add package.json package-lock.json src/ui/Tour.js src/tour.css src/style.css src/ui/index.js` ; `git commit -m "feat(tour): driver.js adapter for the newbie tour"` with a body: driver.js 1.14.0 (MIT, ~5 KB gzipped, no deps) handles the spotlight overlay, popover placement, resize and keyboard; Shepherd/Intro.js are AGPL.

### Task 2: Steps, flag, messages, event

**Files:**
- Create: `src/app/tourSteps.js`, `src/app/tourSteps.test.js`, `src/app/tourFlag.js`, `src/app/tourFlag.test.js`
- Modify: `src/app/messages.js`, `src/config.js` (EVENTS)

**Interfaces:**
- Produces: `tourSteps({ keyboardOnly }: { keyboardOnly: boolean }): TourStep[]` (pure, reads `MESSAGES.tour`); `tourFlag: BrowserFlag` (`createBrowserFlag('magicHands.toured', { whenBlocked: true })`, exported as `hasToured(storage?)` / `markToured(storage?)` like practiceFlag); `EVENTS.TOUR_FINISHED = 'tour_finished'` `// { step, completed }`.
- Step order: `#legend`, `#cam-wrap` (camera mode only), `#card-btn`, `#game-btn`, `#race-btn`. Keyboard mode: 4 steps, the legend text names the keys.
  Ruling: the spec's "yard next-spot area" step became the camera panel, camera play only: the yard hint is a moving element that is hidden until the camera (or a key) is in play, so a spotlight on it would point at nothing; the camera panel is the part a first-time player must understand.

- [ ] **Step 1: Failing tests** `tourSteps.test.js`: `'camera play has 5 steps, keyboard play 4 (no camera step)'`; `'every step points at an id that exists in index.html'` (readFileSync `index.html`, each `element` is `#<id>` and `id="<id>"` is in the file); `'keyboard steps name the keys'` (legend text contains `'1'` and card step text contains `'C'`). `tourFlag.test.js`: mirror `practiceFlag.test.js` (not toured → toured; blocked storage counts as toured).
- [ ] **Step 2: Run** `npx vitest run src/app/tourSteps.test.js src/app/tourFlag.test.js` → FAIL (module not found).
- [ ] **Step 3: Implement** `MESSAGES.tour = Object.freeze({ next: 'Next ➡️', prev: '⬅️ Back', done: 'Got it! 🎉', legend: { title, camera: '…hold a pose still for a second and it flies into the yard', keyboard: '…press 1–6 to place an item, 0 melts' }, camera: { title, text }, card: { title, camera, keyboard }, game: {…}, race: {…} })`; `tourSteps`; `tourFlag`; the EVENTS line.
- [ ] **Step 4: Run** the two tests → PASS. `npm run check` green.
- [ ] **Step 5: Commit** `git add src/app/tourSteps.js src/app/tourSteps.test.js src/app/tourFlag.js src/app/tourFlag.test.js src/app/messages.js src/config.js` ; `git commit -m "feat(tour): tour steps, once-per-browser flag and copy"`.

### Task 3: createTourFlow

**Files:**
- Create: `src/app/createTourFlow.js`, `src/app/createTourFlow.test.js`

**Interfaces:**
- Consumes: `Tour` (Task 1), `tourSteps`, `hasToured`/`markToured`, `EVENTS.TOUR_FINISHED` (Task 2).
- Produces: `createTourFlow({ tour, button, dispatch, isKeyboardOnly, track = NO_TRACK, flag = { isSet: hasToured, set: markToured }, steps = tourSteps })` → `{ onFreePlay(): void, start(): void, get isOpen(): boolean }`. `tour` is `{ isOpen, start(steps), onClose }`-shaped; `createTourFlow` passes its own `onClose` by constructing nothing: `tour` is built in main.js with `onClose: (r) => tourFlow.onClose(r)`, so the returned object also exposes `onClose({ step, completed })`. `button.addEventListener('click', () => dispatch({ type: 'tourStart' }))`.

- [ ] **Step 1: Failing tests** with a fake tour `{ isOpen: false, start: vi.fn() }`, a memory flag, `track = vi.fn()`: `'starts the tour on free play when this browser has not toured'`; `'does not start when the flag is set'`; `'onClose sets the flag and sends tour_finished { step, completed }'` with `{ step: 0, completed: false }` (Esc on step 1) and `{ step: 4, completed: true }`; `'the ❓ button dispatches tourStart'`; `'keyboard play gets the keyboard steps'` (steps spy called with `{ keyboardOnly: true }`).
- [ ] **Step 2: Run** `npx vitest run src/app/createTourFlow.test.js` → FAIL.
- [ ] **Step 3: Implement** `src/app/createTourFlow.js` (JSDoc every export; `NO_TRACK` like createRatingFlow).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git add src/app/createTourFlow.js src/app/createTourFlow.test.js` ; `git commit -m "feat(tour): tour flow: once per browser, replay button, funnel event"`.

### Task 4: `tourStart` Action, `?` key, gate while open

**Files:**
- Modify: `src/types.js` (Action union + a line of doc), `src/input/keyboard.js` + `keyboard.test.js`, `src/app/createActionHandler.js` + `createActionHandler.test.js`

**Interfaces:**
- Produces: Action `{ type: 'tourStart' }`; `keyToAction('?')` → it; `createActionHandler` dep `tour = { isOpen: false, start() {} }` (`{ isOpen: boolean, start(): void }`): while `tour.isOpen` every Action is dropped; `tourStart` refuses while `card.phase !== 'off' || game.isActive || race.isActive`, else `tour.start()`.

- [ ] **Step 1: Failing tests** keyboard: `'? starts the tour'` (`keyToAction('?', { shift: true, code: 'Slash' })` → `{ type: 'tourStart' }`). Action handler: `'tourStart starts the tour in free play'`; `'tourStart does nothing on a card or in a game'`; `'while the tour is open, spawn and gameStart are dropped'` (decor.offerItem and game.start not called).
- [ ] **Step 2: Run** both test files → FAIL.
- [ ] **Step 3: Implement**: keyboard row `if (k === '?') return { type: 'tourStart' };`; `tourHandlers({ tour, card, game, race })` in createActionHandler (file stays ≤ 200 lines: if it would not, move `tourHandlers` into `gameHandlers.js`'s sibling `src/app/tourHandlers.js`); the gate in the returned dispatcher.
- [ ] **Step 4: Run** → PASS; `npm run check` green.
- [ ] **Step 5: Commit** `git add src/types.js src/input/keyboard.js src/input/keyboard.test.js src/app/createActionHandler.js src/app/createActionHandler.test.js` (+ tourHandlers.js if made) ; `git commit -m "feat(tour): tourStart action, ? key, actions dropped while the tour is open"`.

### Task 5: Startup hook and coach pause

**Files:**
- Modify: `src/app/createStartup.js` + test, `src/app/createCoachFlow.js` + test

**Interfaces:**
- Produces: `createStartup({ …, onFreePlay = () => {} })`: called after `startScreen.hide()` on plain Start and on keyboard-only, not on the mode shortcuts. `createCoachFlow({ …, isPaused = () => false })`: `update` returns at once while paused.

- [ ] **Step 1: Failing tests** startup: `'calls onFreePlay after Start the magic and after keyboard-only'`, `'does not call onFreePlay on the card / game / daily / race shortcuts'`. coach: `'feeds the coach nothing while paused'` (coach.update not called; hint not shown).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** both.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git add src/app/createStartup.js src/app/createStartup.test.js src/app/createCoachFlow.js src/app/createCoachFlow.test.js` ; `git commit -m "feat(tour): free-play hook on startup, coach paused while the tour is open"`.

### Task 6: Wiring, markup, docs, e2e

**Files:**
- Modify: `src/main.js`, `index.html` (❓ button in `#hud-actions`, legend keys line), `AGENTS.md`, `e2e/smoke.e2e.js`

- [ ] **Step 1: Markup** `<button id="tour-btn" class="hud-btn" aria-label="How to play">❓</button>` first in `#hud-actions`; legend hint gains `? tour`.
- [ ] **Step 2: Wire** in `main.js`: `const tourFlow = createTourFlow({ tour: new Tour({ labels: MESSAGES.tour, onClose: (r) => tourFlow.onClose(r) }), button: $('tour-btn'), dispatch: (a) => dispatch(a), isKeyboardOnly: () => startup.isKeyboardOnly(), track: events.track });` before `dispatch`; `createActionHandler({ …, tour: tourFlow })`; `createStartup({ …, onFreePlay: tourFlow.onFreePlay })`; `createCoachFlow({ …, isPaused: () => tourFlow.isOpen })`. Keep `main.js` ≤ 200 lines.
- [ ] **Step 3: Browser check** `preview_start` dev server, keyboard mode: tour shows after "No camera?"; keys do nothing while open; Esc closes; reload → no tour; `?` and ❓ replay; `G` then `?` → nothing. Camera mode checked by the user (needs a real camera): note it in the PR.
- [ ] **Step 4: e2e** in the `app` fixture add `await page.addInitScript(() => localStorage.setItem('magicHands.toured', '1'))` so journeys stay as they are; new test `'shows the tour once and replays it with ?'`: a page without the preset flag → `.driver-popover` visible after the keyboard button → `Escape` → hidden and `#decor-hint` visible → press `?` → visible again. Run `npm run test:e2e`.
- [ ] **Step 5: Docs** AGENTS.md: keys line (`?` tour), architecture rows for `createTourFlow`, `tourSteps`, `tourFlag`, `ui/Tour` (the only driver.js importer), `tour.css` in the style list, `tour_finished` in the events paragraph, driver.js in the dependency rule 19 note, tests in rule 20.
- [ ] **Step 6: Verify** `npm run check` and `npm run test:e2e` → green.
- [ ] **Step 7: Commit** `git add src/main.js index.html AGENTS.md e2e/smoke.e2e.js docs/superpowers/specs/2026-12-10-newbie-tour-design.md docs/superpowers/plans/2026-12-10-newbie-tour.md` ; `git commit -m "feat(tour): newbie screen tour wired in, ❓ button, docs and smoke test"`.
