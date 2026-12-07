# 🤝 Gesture Race (2 players) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two people in front of one camera race to make the shown gesture, each on their own half of the screen, 60 s, most points wins.

**Architecture:** A pure `splitByPlayer` turns each camera frame into a left-half and a right-half frame; each half feeds its own `GestureInterpreter`, and the Actions it produces carry `player: 0 | 1`. A new pure `RaceGame` phase machine (`game/`) scores the first correct Action per shared target; `createRaceHooks` shows it through a split `RaceHud` and `RaceResults` over the full-screen camera. `RushGame`, the card and the yard are untouched; `createActionHandler` only learns to route to "whichever game is on".

**Tech Stack:** Plain ES modules, three.js (untouched), MediaPipe GestureRecognizer (`setOptions({ numHands })`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-gesture-race-design.md`

## Global Constraints

- AGENTS.md: files ≤ 200 lines, functions ≤ 40 lines; tuning numbers in `src/config.js`; user text in `src/app/messages.js`; every pure module has a `*.test.js` beside it; only `main.js` touches DOM ids; `game/` and `gestures/` import no three.js or DOM.
- `npm run check` (tests + build) must pass after every task; `npm run test:e2e` after Task 10.
- NormPoints are camera space, not mirrored: **screen-left is camera `x ≥ 0.5`**.
- `RushGame`, `createGameHooks`' behaviour, the leaderboard and challenge links do not change. Race rounds never post a score.
- Players are `0` (left half, "Left") and `1` (right half, "Right"). Keyboard without Shift is player 0; with Shift, player 1.
- Commit after each task with the attribution line `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Review Focus

- A hand exactly on the centre line (`wrist.x === 0.5`) must belong to one half, never both or neither (Task 1 tests it).
- The same handedness on both halves ("Right" and "Right1" across the frame) must keep a stable key per half so hold timing survives detection-order changes (Task 1).
- An Action with no `player` (free play, a stray old producer) must score for player 0, and a `player` out of range must be ignored, not crash (Task 2).
- Shift + a digit key sends `!`/`@`… as `event.key` on US layouts: the digit must be read from `event.code` (Task 3).
- Leaving the race (Esc, Exit, Back) must put the tracker back to 2 hands and the night backdrop back on screen even when the tracker is `null` in keyboard play (Task 8).

---

### Task 1: `splitByPlayer` — one frame, two halves

**Files:**
- Create: `src/gestures/splitByPlayer.js`
- Test: `src/gestures/splitByPlayer.test.js`

**Interfaces:**
- Consumes: `LM.WRIST` from `src/gestures/landmarks.js`; `HandFrame` / `Hand` from `src/types.js`.
- Produces: `splitByPlayer(frame: HandFrame): [HandFrame, HandFrame]` — index 0 is the left half as the players see it (wrist `x ≥ 0.5`), index 1 the right. Each hand's key is its handedness label with any frame-wide digit suffix stripped (`Right1` → `Right`); a collision *inside* a half appends that hand's index in the half (`Right`, `Right1`). Both halves keep `frame.aspect`.

- [ ] **Step 1: Write the failing tests**

```js
const hand = (key, x) => ({ key, gesture: 'None', score: 1, landmarks: [{ x, y: 0.5, z: 0 }] });

it('sends a hand to the half its wrist is in, as the players see it (mirrored)', () => {
  const [left, right] = splitByPlayer({ hands: [hand('Left', 0.8), hand('Right', 0.2)], aspect: 1.5 });
  expect(left.hands.map((h) => h.key)).toEqual(['Left']);
  expect(right.hands.map((h) => h.key)).toEqual(['Right']);
  expect(left.aspect).toBe(1.5); expect(right.aspect).toBe(1.5);
});
it('puts a wrist on the centre line in the left half only', () => {
  const [left, right] = splitByPlayer({ hands: [hand('Right', 0.5)], aspect: 1 });
  expect(left.hands).toHaveLength(1); expect(right.hands).toHaveLength(0);
});
it('keys each half by handedness alone, so "Right1" from the whole frame is "Right" in its half', () => {
  const [left, right] = splitByPlayer({ hands: [hand('Right', 0.8), hand('Right1', 0.2)], aspect: 1 });
  expect(left.hands[0].key).toBe('Right'); expect(right.hands[0].key).toBe('Right');
});
it('keeps two same-handed hands in one half apart', () => {
  const [left] = splitByPlayer({ hands: [hand('Right', 0.9), hand('Right1', 0.7)], aspect: 1 });
  expect(left.hands.map((h) => h.key)).toEqual(['Right', 'Right1']);
});
it('gives two empty halves for an empty frame', () => {
  expect(splitByPlayer({ hands: [], aspect: 1 })).toEqual([{ hands: [], aspect: 1 }, { hands: [], aspect: 1 }]);
});
```

- [ ] **Step 2: Run `npx vitest run src/gestures/splitByPlayer.test.js` — FAIL (module not found)**
- [ ] **Step 3: Implement `splitByPlayer` in `src/gestures/splitByPlayer.js`** (module constant `PLAYERS = 2`; a hand is a fresh object, landmarks shared).
- [ ] **Step 4: Run the test — PASS**
- [ ] **Step 5: Commit** `feat(gestures): split a hand frame into the two players' halves`

---

### Task 2: `RaceGame` — the pure race

**Files:**
- Modify: `src/config.js` (add `RACE` after `GAME`)
- Create: `src/game/raceTypes.js`, `src/game/RaceGame.js`
- Test: `src/game/RaceGame.test.js`

**Interfaces:**
- Consumes: `pickTarget`, `matchesTarget`, `itemTarget` (`src/game/rushTargets.js`); `seededRng`, `randomSeed` (`src/utils/seededRng.js`); `clamp`.
- Produces `RACE` in `config.js` (frozen):
  ```js
  export const RACE = Object.freeze({
    PLAYERS: 2,
    ROUND_S: 60, COUNTDOWN_FROM: 3, STEP_S: 1,
    TARGET_LIMIT_S: 4,        // every target gets this long; nobody made it → the next one
    POINTS: 1, BONUS_POINTS: 3,
    ITEMS: GAME.ITEMS, BONUS_KINDS: GAME.BONUS_KINDS, BONUS_CHANCE: GAME.BONUS_CHANCE,
    BONUS_MIN_START_S: GAME.BONUS_MIN_START_S, BONUS_GAP_S: GAME.BONUS_GAP_S, BLIZZARD_REST_S: GAME.BLIZZARD_REST_S,
    HELD_GRACE_S: GAME.HELD_GRACE_S, ITEM_LIFETIME_S: GAME.ITEM_LIFETIME_S,
  });
  ```
- Produces `src/game/raceTypes.js` typedefs: `RacePhase = 'off' | 'countdown' | 'playing' | 'results'`; `RaceStats = { scores: number[], winner: number | null }`; `RaceHooks = { onPhase?(phase), onCountdown?(n), onTarget?({ target, limitS }), onHit?({ player, target, points, scores, at }), onWrong?({ player, item, target, at }), onTimeout?({ target }), onEnd?(stats: RaceStats) }`.
- Produces `class RaceGame`:
  - `constructor({ hooks = {}, rules = RACE, makeRng = seededRng, newSeed = randomSeed } = {})`
  - getters: `phase`, `isActive` (phase !== 'off'), `isPlaying`, `acceptsActions` (=== isPlaying), `target`, `scores` (a copy, length `rules.PLAYERS`), `timeLeftS`, `targetLeftRatio` (1 → 0), `leader` (the player with the strictly highest score, else `null`).
  - `start(seed = newSeed())` → countdown from any phase, scores reset; `exit()`; `update(dt)`.
  - `offerAction(action)` → `'hit' | 'wrong' | 'ignored'`. `player = action.player ?? 0`; a player outside `0..PLAYERS-1`, a non-playing phase, a non-spawn miss, a bonus target miss, or a held repeat (per player, `HELD_GRACE_S`) → `'ignored'`. A hit adds `POINTS` (or `BONUS_POINTS`) to that player and picks the next target. A blizzard Action always records `lastBlizzardS` (as RushGame).
  - At `ROUND_S` → `'results'`, `onEnd({ scores, winner })`; winner is `leader`.

- [ ] **Step 1: Write the failing tests** (rules `{ ...RACE, ROUND_S: 2, COUNTDOWN_FROM: 1, STEP_S: 0.1, TARGET_LIMIT_S: 0.5, BONUS_CHANCE: 0 }`, `makeRng: () => () => 0`, hooks as `vi.fn()`; helpers `spawnFor(game, player)` builds `{ type: 'spawn', item: game.target.item, at, player }`)

```js
it('counts down, then shows the first target to both players', …) // onCountdown(1), after STEP_S onTarget called, phase 'playing', target.kind 'item'
it('the first correct gesture takes the point and moves the target on', …) // offerAction(spawnFor(game, 1)) → 'hit'; scores [0, 1]; onHit({ player: 1, points: 1, … }); target changed
it('a late hit on the old target by the other player is wrong, not a point', …) // left spawns the previous item → 'wrong', scores unchanged, onWrong({ player: 0 })
it('scores for player 0 when an action carries no player, ignores one out of range', …) // { ...spawn } → 'hit' scores [1,0]; player: 2 → 'ignored'
it('a bonus target is worth BONUS_POINTS', …) // rules with BONUS_CHANCE 1, BONUS_MIN_START_S 0, BONUS_GAP_S 0 after one hit; hearts action → 'hit', +3
it('a target nobody makes in time rolls over without a penalty', …) // update(TARGET_LIMIT_S) → onTimeout, new target, scores unchanged
it('ignores a held repeat of the item a player just hit, per player', …) // same item again by the same player within HELD_GRACE_S → 'ignored'; by the other player → 'wrong'
it('ends after ROUND_S with both scores and the winner, null on a tie', …) // one hit each → winner null; another hit → winner that player
it('ignores actions during the countdown and the results; exit turns it off', …)
it('leader is the player strictly ahead', …) // [2,1] → 0; [1,1] → null
```

- [ ] **Step 2: Run `npx vitest run src/game/RaceGame.test.js` — FAIL**
- [ ] **Step 3: Add `RACE` to `config.js`, write `raceTypes.js`, implement `RaceGame`** (≤ 200 lines; mirror RushGame's countdown/round stepping; no practice, no streaks).
- [ ] **Step 4: Run the test — PASS; `npm run check` — PASS**
- [ ] **Step 5: Commit** `feat(game): RaceGame, a two-player race for one shared target`

---

### Task 3: Actions and keyboard know the player

**Files:**
- Modify: `src/types.js`, `src/input/keyboard.js`
- Test: `src/input/keyboard.test.js`

**Interfaces:**
- Produces in `types.js`: `spawn`, `hearts` and `blizzard` gain `player?: number` ("who made it: 0 left, 1 right; absent means player 0; set by the race's hand input and by Shift on the keyboard"); new Actions `{ type: 'raceStart' }`, `{ type: 'raceExit' }`; `leave` doc: "the race, else the game, else the card".
- Produces `keyToAction(key: string, { shift = false, code = '' } = {}): Action | null`: the key name is `code.slice(5)` when `code` starts with `'Digit'`, else `key.toLowerCase()`; `'v'` → `raceStart`; spawn/hearts/blizzard get `player: 1` **only when `shift`** (no `player` field otherwise, so existing contracts hold). `bindKeyboard` passes `{ shift: event.shiftKey, code: event.code }`.

- [ ] **Step 1: Write the failing tests**

```js
it('V starts a race', () => expect(keyToAction('v')).toEqual({ type: 'raceStart' }));
it('Shift makes the right player: the digit comes from the key code, not "!"', () => {
  expect(keyToAction('!', { shift: true, code: 'Digit1' })).toMatchObject({ type: 'spawn', item: 'tree', player: 1 });
  expect(keyToAction('B', { shift: true, code: 'KeyB' })).toEqual({ type: 'blizzard', player: 1 });
  expect(keyToAction('&', { shift: true, code: 'Digit7' })).toMatchObject({ type: 'hearts', player: 1 });
});
it('without Shift an action carries no player', () => expect(keyToAction('1')).not.toHaveProperty('player'));
it('Shift does not change toggles', () => expect(keyToAction('M', { shift: true, code: 'KeyM' })).toEqual({ type: 'toggleMute' }));
// bindKeyboard: dispatching a keydown { key: '!', code: 'Digit1', shiftKey: true } sends a spawn with player 1
```

- [ ] **Step 2: Run `npx vitest run src/input/keyboard.test.js` — FAIL**
- [ ] **Step 3: Implement; update `types.js`**
- [ ] **Step 4: Run the test — PASS**
- [ ] **Step 5: Commit** `feat(input): Shift plays as the right player, V starts a race`

---

### Task 4: `createActionHandler` routes to whichever game is on

**Files:**
- Modify: `src/app/createActionHandler.js`
- Test: `src/app/createActionHandler.test.js`

**Interfaces:**
- Consumes: `RaceGame` (Task 2) through the same shape it already uses for `game`: `{ phase, isActive, isPlaying, acceptsActions, offerAction(action), start(), exit() }`.
- Produces: a new required dep `deps.race`. A module-private `activeGame({ game, race })` returns `game` when `game.isActive`, else `race` when `race.isActive`, else `null`; `spawn`, `melt`, `blizzard`, `hearts` and `cardStart` use it instead of `game`. New handlers: `raceStart` (refused while the card is on or the solo game is on, or a race is on but not at results; else `closePicker()`, `decor.reset()`, `race.start()`), `raceExit` → `race.exit()`. `gameStart` is also refused while `race.isActive`. `leave`: race → game → card.

- [ ] **Step 1: Add `race = fakeGame()` to the test's `setup` and write the failing tests**

```js
describe('createActionHandler: race routing', () => {
  it('sends spawns and two-hand moves to the race while it plays', …) // race playing, game off → race.offerAction called with the action (player kept), scene untouched
  it('ignores spawns during the race countdown and results', …)
  it('ignores melt while a race is on', …)
  it('raceStart starts from free play and refuses while a card or the solo game is on', …) // race.start called once; with card 'building' or game 'playing' not called
  it('raceStart from the results starts a new race, mid-round it does not', …)
  it('gameStart refuses while a race is on', …)
  it('Esc leaves the race first', …) // race playing + game off → race.exit, not card.exit
});
```

- [ ] **Step 2: Run `npx vitest run src/app/createActionHandler.test.js` — FAIL**
- [ ] **Step 3: Implement** (if the file passes 200 lines, move `gameHandlers` + the new `raceHandlers` to `src/app/modeHandlers.js` and import them).
- [ ] **Step 4: Run the test — PASS**
- [ ] **Step 5: Commit** `feat(app): route actions to the race while it is on`

---

### Task 5: `createHandInput` reads two halves during a race

**Files:**
- Modify: `src/app/createHandInput.js`
- Test: `src/app/createHandInput.test.js`

**Interfaces:**
- Consumes: `splitByPlayer` (Task 1).
- Produces: new deps `deps.race: { isActive: boolean }`, `deps.interpreters: GestureInterpreter[]` (one per player, index = player), `deps.split = splitByPlayer`. While `race.isActive`: `frames = split(frame)`; each `interpreters[i].update(frames[i], now)`; actions are dispatched as `{ ...action, player: i }`; cursors are the halves' cursors concatenated (player 0 first); the label is both labels joined with `'  ·  '`. Otherwise the single `interpreter` is used exactly as today. The returned `{ hands, fired }` still counts the whole frame.

- [ ] **Step 1: Write the failing tests** (setup gains `race = { isActive: false }`, `interpreters: [fakeInterp(actionsA), fakeInterp(actionsB)]`, `split: vi.fn(() => [HALF_A, HALF_B])`)

```js
it('in a race, each half goes to its own interpreter and its actions carry the player', …)
  // interpreters[0].update(HALF_A, 1000), interpreters[1].update(HALF_B, 1000); dispatch({ ...SPAWN, player: 0 }), dispatch({ ...SPAWN_B, player: 1 })
it('in a race, both halves\' cursors show and the labels join', …)
it('outside a race the single interpreter reads the frame and the halves are untouched', …)
```

- [ ] **Step 2: Run — FAIL**
- [ ] **Step 3: Implement** with a private `readGestures(frame, now) → { actions, cursors, label }` so `update` stays short.
- [ ] **Step 4: Run — PASS**
- [ ] **Step 5: Commit** `feat(app): hand input reads each player's half during a race`

---

### Task 6: `HandTracker.setNumHands` and the camera view helper

**Files:**
- Modify: `src/gestures/HandTracker.js`, `src/config.js` (`MEDIAPIPE.RACE_NUM_HANDS: 4` with a comment: "two players, two hands each; costs frame rate, so only while a race is on"), `src/app/createCardHooks.js`
- Create: `src/app/cameraView.js`

**Interfaces:**
- Produces `HandTracker#setNumHands(n: number): Promise<void>` → `this.#recognizer.setOptions({ numHands: n })`.
- Produces `showCameraView({ stage, backdrop, bgVideo }, shown: boolean): void` in `src/app/cameraView.js`: `backdrop.visible = !shown`; `bgVideo.hidden = !shown`; when shown and `bgVideo.srcObject && bgVideo.paused`, `bgVideo.play().catch(() => {})` (keep the existing comment on why); `stage.setCoverSource(shown ? bgVideo : null)`. `createCardHooks`' `showView` calls it with `isCameraShown` instead of its own `showVideo` (delete `showVideo`).

- [ ] **Step 1: Implement both; run `npm run check` — PASS** (no unit tests: adapter + DOM; the card hooks keep their existing tests green)
- [ ] **Step 2: Commit** `refactor(app): shared full-screen camera view; tracker can change its hand count`

---

### Task 7: `RaceHud`, `RaceResults`, markup and styles

**Files:**
- Create: `src/ui/hudHelpers.js` (+ `src/ui/hudHelpers.test.js`), `src/ui/RaceHud.js`, `src/ui/RaceResults.js`, `src/race-mode.css`
- Modify: `src/ui/GameHud.js` (import `replay`, `formatClock` from `hudHelpers.js`; delete its copies), `src/ui/index.js`, `src/style.css` (`@import './race-mode.css'; /* Gesture Race: split board, divider, results */`), `index.html`, `src/app/messages.js`

**Interfaces:**
- `hudHelpers.js`: `formatClock(s: number): string` ("0:42", rounded up) and `replay(el, className, all = TARGET_ANIMATIONS)` moved from GameHud unchanged. Test `formatClock`: `formatClock(42) → '0:42'`, `formatClock(59.2) → '1:00'`, `formatClock(0) → '0:00'`.
- `messages.js` additions: `playRaceButton: '👥 Play together'`, `exitRaceButton: '✖ Exit race'`, `raceGo: 'Race! 🏁'`, `racePlayers: Object.freeze(['Left', 'Right'])`, `raceWin: (name) => \`${name} wins 🏆\``, `raceTie: "It's a tie 🤝"`.
- `class RaceHud`: `constructor({ body, button, board, labels: { play, exit, players } })` fills `board` with two `.race-half[data-player]` blocks (name, `#race-score-N`, a target card `#race-target-N` with `#race-target-emoji-N`, label, gesture, `.game-bar` fill, and a `.race-pops`) around `#race-divider` holding `#race-time`. Methods mirror `GameHud`: `setActive(active)` (body class `race-mode`, button text), `showBoard(visible)`, `showTarget({ label, emoji, gesture, isBonus })` (both halves), `hideTarget()`, `render({ scores, timeLeftS, targetLeftRatio, leader })` (writes only changed text; `.leading` class on the leader's score), `popPoints(player, text)`, `shake(player)`, `onButton(fn)`.
- `class RaceResults`: `constructor(root)` reads `[data-stat]` parts `line`, `score0`, `score1`, `playAgain`, `back`; `show({ scores, line })`, `hide()`, `onPlayAgain(fn)`, `onBack(fn)`.
- `index.html`: `<button id="race-btn" class="hud-btn">👥 Play together</button>` in `#hud-actions`; `<div id="race-hud" hidden></div>`; `#race-results` (hidden) with the five `data-stat` parts, `#race-again` and `#race-back` buttons; `<button id="start-race-btn">👥 Play together</button>` after the Rush button; legend keys line gains `V race (Shift+key = right player)`.
- `race-mode.css`: `body.race-mode` hides `#legend`, `#card-btn`, `#game-btn`; `body.card-mode #race-btn, body.game-mode #race-btn { display: none }`; `#race-hud` is a fixed full-width flex row (two halves, divider at 50% as a 2 px vertical line with the clock pill at the bottom); target cards reuse `#game-target`'s look (copy the rules under a `.race-target` class, `.pop` / `.shake` / `.bonus`); `.race-score.leading` is gold.

- [ ] **Step 1: Write the `formatClock` tests; run — FAIL; create `hudHelpers.js`; switch `GameHud` to it; run `npm run check` — PASS**
- [ ] **Step 2: Add the messages, markup, CSS, `RaceHud`, `RaceResults`, and their `ui/index.js` exports; `npm run check` — PASS**
- [ ] **Step 3: Commit** `feat(ui): split race board, divider and results`

---

### Task 8: `createRaceHooks`

**Files:**
- Create: `src/app/targetFeedback.js` (move `describeTarget`, `popItem`, `BONUS_SOUNDS` out of `createGameHooks.js`, exported; `popItem(deps, item, at, lifetimeS = GAME.ITEM_LIFETIME_S)`), `src/app/createRaceHooks.js`
- Modify: `src/app/createGameHooks.js` (import from `targetFeedback.js`), `src/config.js` (`EVENTS.RACE_FINISHED: 'race_finished', // { scores }`)
- Test: `src/app/createRaceHooks.test.js`

**Interfaces:**
- Consumes: `RaceHooks` (Task 2), `RaceHud` / `RaceResults` (Task 7), `showCameraView` and `setNumHands` (Task 6), `MESSAGES` (Task 7).
- Produces `createRaceHooks(deps): RaceHooks` with deps `{ stage, items, catalog, bursts, toast, sfx, countdown, hud, results, backdrop, bgVideo, getTracker, numHands = { race: MEDIAPIPE.RACE_NUM_HANDS, solo: MEDIAPIPE.NUM_HANDS }, track = NO_TRACK }`:
  - `onPhase(phase)`: `hud.setActive(phase !== 'off')`; `hud.showBoard(countdown || playing)`; `hud.hideTarget()` unless playing; `results.hide()` unless results; `countdown.hide()` unless countdown; `showCameraView(deps, phase !== 'off')`; on entering from `'off'` → `getTracker()?.setNumHands(numHands.race)`, on `'off'` → `setNumHands(numHands.solo)` (a rejected promise is `console.error`ed; a `null` tracker is fine); `'countdown'` → `items.meltAll()`; `'playing'` → `toast.show(MESSAGES.raceGo)`.
  - `onCountdown(n)`: `countdown.show(n)`, `sfx.play('beep')`.
  - `onTarget({ target })`: `hud.showTarget(describeTarget(target, catalog))`.
  - `onHit({ player, target, points, at })`: `hud.popPoints(player, \`+${points}\`)`; item → `popItem(deps, target.item, at, RACE.ITEM_LIFETIME_S)`, bonus → `sfx.play(BONUS_SOUNDS[kind])`.
  - `onWrong({ player })`: `hud.shake(player)`, `sfx.play('boop')`.
  - `onTimeout()`: `hud.shake(0)`, `hud.shake(1)`.
  - `onEnd({ scores, winner })`: `results.show({ scores, line: winner === null ? MESSAGES.raceTie : MESSAGES.raceWin(MESSAGES.racePlayers[winner]) })`; `sfx.play('cheer')`; `track(EVENTS.RACE_FINISHED, { scores })`.

- [ ] **Step 1: Write the failing tests** (fakes as in `createGameHooks.test.js`)

```js
it('a race shows the full-screen camera and asks the tracker for four hands; leaving restores both', …)
  // onPhase('countdown'): backdrop.visible false, bgVideo.hidden false, stage.setCoverSource(bgVideo), setNumHands(4)
  // onPhase('off'): backdrop.visible true, bgVideo.hidden true, setCoverSource(null), setNumHands(2)
it('survives a missing tracker (keyboard play)', …) // getTracker: () => null, no throw
it('a hit pops the points on that player\'s half and the item at the hand', …)
it('a wrong gesture shakes only that half', …)
it('results name the winner, or a tie, and count the round', …) // winner 1 → "Right wins 🏆"; null → tie; track('race_finished', { scores })
```

- [ ] **Step 2: Run `npx vitest run src/app/createRaceHooks.test.js` — FAIL**
- [ ] **Step 3: Create `targetFeedback.js`, point `createGameHooks` at it (its tests stay green), implement `createRaceHooks`**
- [ ] **Step 4: Run — PASS; `npm run check` — PASS**
- [ ] **Step 5: Commit** `feat(app): race hooks: split HUD, camera view, four hands`

---

### Task 9: Wire it up

**Files:**
- Modify: `src/main.js`, `src/ui/StartScreen.js`, `src/app/createStartup.js` (+ test), `src/app/createFrameLoop.js` (+ test), `src/app/ambientMode.js` (+ test), `AGENTS.md`

**Interfaces:**
- `StartScreen`: constructor gains `raceButton`; `onStartRace(handler)`; `setBusy` disables it too. `createStartup`: `startScreen.onStartRace(startThen('raceStart'))` (test: the race button starts the camera then dispatches `raceStart`).
- `createFrameLoop`: deps gain `race`, `raceHud`; order becomes `… game.update → gameHud.render (if game.isActive) → race.update(dt) → raceHud.render(race) (if race.isActive) → ambientFlow.update …` (test `STEPS` and a "draws the race board only while a race is on" case).
- `ambientMode`: `isAmbientActive({ cardPhase, isGameActive, isRaceActive })` false while a race is on; `createAmbientFlow` gains `race` (test).
- `main.js`: `CURSOR_COLORS = [0xffd23f, 0xffd23f, 0x7cf3ff, 0x7cf3ff]` (one colour per player, two hands each); `const interpreters = [new GestureInterpreter(), new GestureInterpreter()]`; `raceHud = new RaceHud({ body: document.body, button: $('race-btn'), board: $('race-hud'), labels: { play: MESSAGES.playRaceButton, exit: MESSAGES.exitRaceButton, players: MESSAGES.racePlayers } })`; `raceResults = new RaceResults($('race-results'))`; `race = new RaceGame({ hooks: createRaceHooks({ stage, items, catalog: ITEM_CATALOG, bursts, toast, sfx, countdown, hud: raceHud, results: raceResults, backdrop, bgVideo: dom.bgVideo, getTracker: () => startup.getTracker(), track: events.track }) })` (lazy `getTracker` since `startup` is built later); pass `race` to `createActionHandler`, `createHandInput` (`race, interpreters`), `createFrameLoop` (`race, raceHud`), `createAmbientFlow`; `decorFlow.isFreePlay` adds `&& !race.isActive`; `startScreen` gets `raceButton: $('start-race-btn')`; buttons: `raceHud.onButton(() => dispatch({ type: race.isActive ? 'raceExit' : 'raceStart' }))`, `raceResults.onPlayAgain(() => dispatch({ type: 'raceStart' }))`, `raceResults.onBack(() => dispatch({ type: 'raceExit' }))`.
- `AGENTS.md`: add `splitByPlayer.js`, `RaceGame.js`, `raceTypes.js`, `createRaceHooks.js`, `cameraView.js`, `targetFeedback.js`, `RaceHud`, `RaceResults`, `hudHelpers`, `race-mode.css` to the tree; a "Gesture Race" paragraph in the data flow; the frame order line; the keyboard line (`V`, Shift); the test list.

- [ ] **Step 1: Update the three unit tests (startup, frame loop, ambient) — run — FAIL**
- [ ] **Step 2: Implement the wiring; `npm run check` — PASS** (if `main.js` passes 200 lines, move the race block into `src/app/createRaceSetup.js` returning `{ race, raceHud, raceResults, interpreters }`)
- [ ] **Step 3: `npm run dev`, keyboard mode: press V, 3-2-1, both halves show the target, `1` scores left, `Shift+1`… scores right, Esc leaves and the night scene is back; then with the camera: two people, cursors on each half, a hit pops the item at the right hand**
- [ ] **Step 4: Update AGENTS.md; commit** `feat: Gesture Race, a two-player split-screen mode`

---

### Task 10: Smoke test

**Files:**
- Modify: `e2e/smoke.e2e.js`

- [ ] **Step 1: Add the test** (reuse `pressUntilChanged`, `holdsWithin`, `gameTime`, `PHASE_SLACK_S`; import `RACE`)

```js
test('two keyboard players race to the results', async ({ page, app }) => {
  await page.keyboard.press('v');
  const target = page.locator('#race-target-0');
  expect(await holdsWithin(page, RACE.COUNTDOWN_FROM + PHASE_SLACK_S, () => target.isVisible())).toBe(true);
  const raceStart = await gameTime(page);
  const scoreOf = (p) => async () => Number(await page.locator(`#race-score-${p}`).textContent());
  const keyFor = async () => KEY_FOR_TARGET[(await page.locator('#race-target-emoji-0').textContent()) ?? ''];
  await pressUntilChanged(page, async () => page.keyboard.press(await keyFor()), scoreOf(0), await scoreOf(0)());
  await pressUntilChanged(page, async () => page.keyboard.press(`Shift+${await keyFor()}`), scoreOf(1), await scoreOf(1)());
  const results = page.locator('#race-results');
  const leftS = raceStart + RACE.ROUND_S + PHASE_SLACK_S - (await gameTime(page));
  expect(await holdsWithin(page, leftS, () => results.isVisible())).toBe(true);
  await expect(page.locator('[data-stat="line"]')).toHaveText(/wins|tie/);
  expect(app.rpcs).not.toContain('submit_score');
  await page.keyboard.press('Escape');
  await expect(results).toBeHidden();
});
```

- [ ] **Step 2: `npm run test:e2e` — PASS** (Shift + a letter key such as `b` is `Shift+b` in Playwright; digits are `Shift+1`)
- [ ] **Step 3: `npm run check` — PASS; commit** `test: smoke test for a two-player race`
