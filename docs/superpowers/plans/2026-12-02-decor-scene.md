# Decor Scene Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Free play builds one fixed Christmas yard scene: each gesture flies its item to that item's own spot; a hint marks the next spot; the finished scene celebrates and stays until 👎 resets it.

**Architecture:** A pure `src/decor/` domain (layout data, `DecorSession` for filled spots with a base-first rule, `DecorScene` phase machine with hooks) takes the same `spawn` detour Card Mode does. `createDecorHooks` turns its events into `items.place` / `items.reject` / confetti; `Stage.groundToWorld` maps a spot to the world; a shared `SpotHint` widget (extracted from `CardOverlay`) shows the next spot.

**Tech Stack:** Plain ES modules, three.js, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-02-decor-scene-design.md`

## Global Constraints

- AGENTS.md: files ≤ 200 lines, functions ≤ 40 lines, `decor/` imports only `config`, `utils` and itself, tuning numbers in `config.js`, JSDoc on exports, `Object.freeze` tables, `npm run check` green.
- Gesture swap: ✌️ Victory → `candy`, 👍 Thumb_Up → `gift`. Keys `3` gift / `4` candy unchanged.
- Timing: `DECOR.REPLACE_GRACE_S = 2`; flights reuse `CARD.FLY_S`.
- Both the tree (built-in topper) and the snowman (built-in top hat) already carry a small version of the stacked item; the ⭐ and 🎅 spots sit just above them on purpose.

## Review Focus

1. A spawn offered while the scene is `complete` → rejected (tumble), never a ninth item. (Task 3 test)
2. ⭐ before 🎄 / 🎅 before ⛄ → rejected with `reason: 'base'`, and the hint never points at a stacked spot whose base is empty. (Tasks 2, 3 tests)
3. 👎 in free play resets the scene *and* melts items; the hint reappears. (Task 5 test)
4. Starting a card or the game while a half-built scene stands → scene reset so returning to free play starts empty. (Task 5 test)
5. Window resize: pinned items follow their spot (target function re-read per frame, as the card does). Browser check only.

---

### Task 1: Gesture swap

**Files:** Modify `src/gestures/gestureMap.js`, `src/gestures/gestureMap.test.js`, `index.html` (legend), `README.md` (gesture table).

- [ ] Test in `gestureMap.test.js`: `gestureForItem('candy')` is `'✌️'`, `gestureForItem('gift')` is `'👍'`. Run `npx vitest run src/gestures` → FAIL.
- [ ] Swap the `item` of the `Victory` and `Thumb_Up` rows (and their `result` emoji). Legend rows and README rows follow.
- [ ] `npx vitest run src/gestures` → PASS. Commit `feat(gestures): victory makes candy canes, thumb up a gift`.

### Task 2: Decor layout and session (pure)

**Files:** Create `src/decor/decorLayout.js`, `src/decor/decorLayout.test.js`, `src/decor/DecorSession.js`, `src/decor/DecorSession.test.js`. Modify `src/config.js` (`DECOR`).

**Produces:**
```js
/** @typedef {{ id: string, item: string, x: number, lift: number, size: number, base?: string }} DecorSpot */
export const DECOR_SPOTS; // frozen array, in hint order: tree, star, snowman, hat, candy-l, candy-r, gift-l, gift-r
export class DecorSession {
  constructor(spots = DECOR_SPOTS)
  place(item) → DecorSpot | null          // first free spot for the item whose base (if any) is filled
  hasBase(item) → boolean                  // false only when every free spot of this kind waits on an empty base
  get nextSpot → DecorSpot | null          // first spot in order that is free and whose base is filled
  get isComplete → boolean
  get filledIds → string[]
  reset()
}
```
`config.js`: `export const DECOR = Object.freeze({ REPLACE_GRACE_S: 2, CONFETTI_BURSTS: 5, CONFETTI_Y: 0.16 })`.

- [ ] `decorLayout.test.js`: 8 spots; ids unique; every `x` in 0.05..0.95; `lift >= 0`; each `base` names an existing id of a different item; items ⊆ catalog keys; counts { tree 1, star 1, snowman 1, hat 1, candy 2, gift 2 }.
- [ ] `DecorSession.test.js`: `place('star')` is null while tree empty and `hasBase('star')` false; after `place('tree')`, `place('star')` returns the star spot; `nextSpot` skips star/hat while bases empty; two candies then third → null; `isComplete` after all 8; `reset` empties.
- [ ] Run → FAIL. Implement. Layout values (tune later in browser): snowman x .14 lift 0 size .9; hat x .14 base snowman size .8, lift = snowman head top in builder units (≈ 2.28 + 0.3 + 0.5) scaled by the snowman spot's world scale; candy-l x .40, candy-r x .50, lift 0, size .75; tree x .76 lift 0 size 1.0; star x .76 base tree size .6, lift = tree tip (≈ 3.5 builder units) scaled by the tree spot's world scale; gift-l x .66, gift-r x .88, lift 0, size .7. World scale of a spot = spot.size × ITEMS.SCALE × mean(catalog size range); compute in the layout file with a documented helper so lifts read as builder units.
- [ ] Run → PASS. Commit `feat(decor): scene layout and spot session`.

### Task 3: DecorScene phase machine (pure)

**Files:** Create `src/decor/DecorScene.js`, `src/decor/DecorScene.test.js`.

**Produces:**
```js
/** @typedef {'building' | 'complete'} DecorPhase */
export class DecorScene {
  constructor({ hooks = {}, spots = DECOR_SPOTS, timing = DECOR } = {})
  get phase, get nextSpot, get filledIds
  offerItem(item, from) → 'placed' | 'rejected' | 'ignored'
  update(dt)   // grace clock only
  reset()      // → building, hooks.onReset()
}
// hooks: onPlace({ spot, item, from }), onReject({ item, from, reason: 'full' | 'base' | 'complete' }), onComplete(), onReset()
```

- [ ] Tests: place tree → `'placed'`, onPlace called with the tree spot; star first → `'rejected'` reason `'base'`; third candy → `'rejected'` reason `'full'`; repeat of a kind placed < 2 s ago (via `update`) → `'ignored'`, no hook; same after 2.1 s → `'rejected'`; filling all 8 → `onComplete` once, `phase === 'complete'`; any offer when complete → `'rejected'` reason `'complete'`; `reset()` → `'building'`, `onReset`, `nextSpot` is tree again.
- [ ] Run → FAIL. Implement (mirror `CardMode.offerItem`'s grace: `#placedAtS` map vs `#clockS`).
- [ ] Run → PASS. Commit `feat(decor): DecorScene phase machine`.

### Task 4: Stage.groundToWorld and SpotHint

**Files:** Modify `src/scene/Stage.js` (+ `groundToWorld`, `groundToScreen`), Create `src/ui/SpotHint.js`, Modify `src/ui/CardOverlay.js` (delegate `setHint` to a `SpotHint`), `src/card-mode.css` (selector `#card-hint` → `.spot-hint`), `index.html` (add `<div id="decor-hint" class="spot-hint" hidden></div>`; give `#card-hint` the class).

**Produces:**
```js
Stage.prototype.groundToWorld({ x, lift }) → THREE.Vector3   // x screen 0..1 (as seen) → world x; y = groundY + lift; z = 0
Stage.prototype.groundToScreen({ x, lift }) → { x, y }      // CSS px, for the hint
export class SpotHint { constructor(el); set(screenPoint | null, emoji = '', key = '') }
```
`CardOverlay` keeps `setHint(screenPoint, emoji, key)` and forwards to its own `SpotHint`.

- [ ] Implement; no unit tests (DOM/three). `npm run build` → OK. Commit `refactor(ui): shared SpotHint; Stage.groundToWorld`.

### Task 5: Hooks, action handler, main wiring

**Files:** Create `src/app/createDecorHooks.js`. Modify `src/app/createActionHandler.js`, `src/app/createActionHandler.test.js`, `src/app/messages.js`, `src/main.js`.

**Interfaces:**
```js
export function createDecorHooks({ stage, items, catalog, bursts, toast, sfx, confetti = DECOR }) → DecorHooks
// onPlace → items.place(item, from, () => stage.groundToWorld(spot), spot.size); bursts at `from`; toast pick(def.notes); sfx 'spawn'
// onReject → items.reject(item, from); toast: reason 'base' → MESSAGES.decorNotYet(baseItemEmoji) ; else pick(MESSAGES.cardWrong); sfx 'boop'
// onComplete → CONFETTI_BURSTS bursts across the top (stage.groundToWorld with x spread, lift = view height × (1 - CONFETTI_Y)); sfx 'cheer'; toast MESSAGES.decorDone
```
`createActionHandler` gains dep `decor`: free-play `spawn` → `decor.offerItem(item, stage.toWorld(at))`; free-play `melt` → `items.meltAll()` + `decor.reset()` (toast as today; "nothing to melt" only when 0 items melted); `cardStart` (when it opens the picker) and `gameStart` → `decor.reset()`.
`messages.js`: `decorWelcome: 'Build the yard! Start with ✋ for the 🎄'`, `decorDone: 'Yard complete! 🎉'`, `decorNotYet: (emoji) => \`Not yet, place the ${emoji} first\``.
`main.js`: construct `DecorScene` with `createDecorHooks`; pass `decor` to the handler; in `tick()` before `cardFlow.update()`: `decor.update(dt)` and mirror `decor.nextSpot` into `decorHint` (hidden while card or game is on), with the key shown when `!dom.bgVideo.srcObject`. Welcome toasts use `decorWelcome`.

- [ ] Tests in `createActionHandler.test.js` (fake `decor = { offerItem: vi.fn(), reset: vi.fn() }`, fake `items = { spawn, meltAll }`): free-play spawn calls `decor.offerItem('tree', AT)` and never `items.spawn`; card building spawn still calls `card.offerItem`; free-play melt calls `decor.reset` and `items.meltAll`; `gameStart` and `cardStart` call `decor.reset`.
- [ ] Run → FAIL. Implement. Run `npm run check` → PASS. Commit `feat(decor): free play builds the yard scene`.

### Task 6: Docs and browser check

**Files:** Modify `AGENTS.md` (structure tree: `decor/`, `ui/SpotHint`, `app/createDecorHooks`; data-flow block; tests list), `README.md` (free-play paragraph).

- [ ] Update docs. `npm run check` → PASS.
- [ ] Browser (keyboard mode): 1 → tree flies right; 5 before 1 → tumbles with "Not yet"; 2, 6 → hat on snowman; 4 4 4 → third tumbles; 3 3; all 8 → confetti + toast; 1 → tumbles; 0 → melts, hint back on tree. Resize window → items stay on spots. C → picker, Esc → scene empty. Tune layout numbers by eye at landscape and portrait.
- [ ] Commit `docs: decor scene in AGENTS.md and README`.
