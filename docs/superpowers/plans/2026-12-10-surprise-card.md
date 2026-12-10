# Surprise! Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fourth Card Mode layout, "Surprise! 😱", whose snowman (always placed last) comes alive, lunges at the camera with a roar, and the photo is snapped at the player's reaction.

**Architecture:** Template data marks the card (`finale: 'scare'`) and its last-only snowman spot (`last: true`). Pure `CardSession` locks that spot until the others are full; pure `CardMode` gets a `scaring` phase that replaces celebrate + countdown, fires `onLunge` after a still beat and `onCapture` at the reaction moment. The 3D side is a new `lunge` motion plus an angry look on the snowman builder, triggered from `createCardHooks`.

**Tech Stack:** Plain JS ES modules, three.js, Vite, Vitest, Playwright (smoke).

**Spec:** `docs/superpowers/specs/2026-12-10-surprise-card-design.md`

## Global Constraints

- AGENTS.md rules apply: files ≤ 200 lines, functions ≤ 40 lines; `card/` imports only `config`, `utils` and itself; no magic numbers (tuning in `config.js`); `#private` by default; JSDoc every export.
- `src/main.js` is already 201 lines: add **no new lines** to it (extend an existing line).
- `src/items/ItemManager.js` is exactly 200 lines: **do not edit it**.
- New logic: failing test first.
- Other layouts (Classic, Cozy, Party) behave exactly as today.
- Cartoonish only; the snowman never covers the player's face (`CARD.FACE_ZONE`) in the exported photo.
- Stage files by name when committing (never `git add -A`; never commit `.claude/` or `factory/`). Work on branch `feature/surprise-card`.
- Visual work (Task 5: angry snowman look, shake CSS) is built with `agy -p "<brief>" --mode accept-edits` when `agy` is installed (`command -v agy`); logic tasks stay on Claude.
- Done = `npm run check` passes, `npm run test:e2e` passes, checked in the browser (keyboard mode) at a landscape and a portrait size, exported PNG inspected.

## Review Focus

1. **Snowman gesture made early** → it tumbles off with the "last" toast; the scare does not fire and the card does not complete. (Task 3 test.)
2. **Snowman pose still held right after it lands** → ignored (no scolding, no second scare). (Task 3 test.)
3. **Retake clicked while the snowman is still big or returning** → the new lunge starts from where it is but peaks at the *original* placed size × `PEAK_SCALE`, never compounding. (Task 4 test.)
4. **Exit or New card mid-scare** → no capture fires, no lunge fires later, the snowman melts. (Task 3 test.)
5. **Hide me toggled mid-scare** → view switches, but the roar/lunge/angry face do not replay (existing `isNew` guard in `onPhase`). (Task 6 browser check.)

---

### Task 1: Scare tuning + the Surprise! layout data

**Files:**
- Modify: `src/config.js` (inside `CARD`, after `FACE_ZONE`)
- Modify: `src/card/templates.js`
- Test: `src/card/templates.test.js`

**Interfaces:**
- Produces: `CARD.SCARE` = `Object.freeze({ STILL_S: 0.6, LUNGE_S: 0.5, REACT_S: 0.4, HOLD_S: 1.0, RETURN_S: 0.5, PEAK_SCALE: 4, PEAK_POINT: Object.freeze({ x: 0.84, y: 1.0 }) })`, each with a comment — seconds; `PEAK_SCALE` multiplies the placed size; `PEAK_POINT` is the card-space point the snowman's base lunges to (starting values, tuned in Task 6).
- Produces: typedef `Spot` gains `last?: boolean` ("fills only after every other spot"); `CardTemplate` gains `finale?: 'scare'`.
- Produces: `CARD_TEMPLATES.surprise` = `{ id: 'surprise', name: 'Surprise!', emoji: '😱', title: 'Surprise!', palette: { frame: '#0d47a1', accent: '#e1f5fe', title: '#ffffff', text: '#b3e5fc' }, frame: 'pine', finale: 'scare', spots: [star (0.14, 0.22, 0.55), hat (0.86, 0.22, 0.6), tree (0.12, 0.94, 0.6), gift (0.4, 0.95, 0.5), snowman (0.86, 0.94, 0.65, last)] }`, spot ids equal to item names.
- Produces: `spot(id, item, x, y, size, { last } = {})` — the existing helper gains an optional 6th argument; the `last` key is present only when true.

- [ ] **Step 1: Write the failing tests** in `templates.test.js` (replace the old `'has classic, cozy and party'` test; the existing face-zone and frozen tests now also cover `surprise`):

```js
it('has classic, cozy, party and surprise', () => {
  expect(Object.keys(CARD_TEMPLATES).sort()).toEqual(['classic', 'cozy', 'party', 'surprise']);
});
it.each(Object.values(CARD_TEMPLATES))('$id: a last-only spot is the final spot, and only on a scare card', (t) => {
  const lastOnly = t.spots.filter((s) => s.last);
  if (t.finale === 'scare') {
    expect(lastOnly).toHaveLength(1);
    expect(t.spots.at(-1).last).toBe(true);
  } else {
    expect(lastOnly).toHaveLength(0);
  }
});
it('surprise ends with the snowman', () => {
  expect(CARD_TEMPLATES.surprise.spots.at(-1).item).toBe('snowman');
});
it('the scare photo is taken while the snowman is still at its peak', () => {
  expect(CARD.SCARE.REACT_S).toBeLessThan(CARD.SCARE.HOLD_S);
});
```

- [ ] **Step 2: Run** `npx vitest run src/card/templates.test.js` — expect FAIL (no `surprise`, no `CARD.SCARE`).
- [ ] **Step 3: Add `CARD.SCARE`, the typedef fields, the `spot` option and the `surprise` template** with the values above.
- [ ] **Step 4: Run** `npx vitest run src/card/templates.test.js` — expect PASS.
- [ ] **Step 5: Commit**

```bash
git add src/config.js src/card/templates.js src/card/templates.test.js
git commit -m "feat(card): Surprise! layout data and scare timings"
```

---

### Task 2: CardSession locks a last-only spot

**Files:**
- Modify: `src/card/CardSession.js`
- Test: `src/card/CardSession.test.js`

**Interfaces:**
- Consumes: `Spot.last` (Task 1).
- Produces: `place(item)` never fills a `last` spot while any other spot is empty (returns `null`).
- Produces: `isWaiting(item: string): boolean` — true when an empty `last` spot wants this item and some other spot is still empty.

- [ ] **Step 1: Write the failing tests** with a local frozen fixture `LAST_TEMPLATE` (spots: tree `a`, star `b`, snowman `c` with `last: true`):

```js
it('keeps a last-only spot locked until every other spot is filled', () => {
  const s = new CardSession(LAST_TEMPLATE);
  expect(s.place('snowman')).toBeNull();
  expect(s.isWaiting('snowman')).toBe(true);
  s.place('tree'); s.place('star');
  expect(s.isWaiting('snowman')).toBe(false);
  expect(s.place('snowman')).toMatchObject({ id: 'c' });
  expect(s.isComplete).toBe(true);
});
it('isWaiting is false for items with no last-only spot', () => {
  const s = new CardSession(LAST_TEMPLATE);
  expect(s.isWaiting('tree')).toBe(false);
  expect(s.isWaiting('hat')).toBe(false);
});
```

- [ ] **Step 2: Run** `npx vitest run src/card/CardSession.test.js` — expect FAIL.
- [ ] **Step 3: Implement** the lock in `place` and the `isWaiting` method (one private helper `#othersFilled(spot)` covers both).
- [ ] **Step 4: Run** `npx vitest run src/card/CardSession.test.js` — expect PASS (old tests unchanged).
- [ ] **Step 5: Commit**

```bash
git add src/card/CardSession.js src/card/CardSession.test.js
git commit -m "feat(card): last-only spot waits for the rest of the card"
```

---

### Task 3: CardMode `scaring` phase, reject reasons, `onLunge`

**Files:**
- Modify: `src/card/CardMode.js`
- Test: `src/card/CardMode.test.js`

**Interfaces:**
- Consumes: `CardSession.isWaiting` (Task 2); `template.finale`, `Spot.last`, `timing.SCARE` (Task 1).
- Produces: `Phase` adds `'scaring'`.
- Produces: `onReject` payload is now `{ item, from, reason: 'wrong' | 'last' }` (`'last'` when `session.isWaiting(item)`). The grace-ignore check still runs first.
- Produces: hook `onLunge?: (e: { spot: Spot }) => void` — the card's `last` spot; fired once per scare.
- Behaviour: when a card with `finale === 'scare'` completes, enter `'scaring'` (not `'celebrating'`). In `update(dt)`, in this order: once `elapsedS ≥ SCARE.STILL_S` fire `onLunge` (once); once `elapsedS ≥ STILL_S + LUNGE_S + REACT_S` enter `'capturing'` and fire `onCapture` (one big `dt` may do both). No `onCountdown` on a scare card. `retake()` on a scare card re-enters `'scaring'` instead of `'countdown'`. `'scaring'` is not interactive (not in `INTERACTIVE`).

- [ ] **Step 1: Write the failing tests.** Add `onLunge: []` to `recordingHooks`; a frozen `SCARE_FIXTURE` (`id: 'scare'`, `finale: 'scare'`, spots tree `a`, snowman `c` with `last: true`) registered next to `fixture`; `TIMING.SCARE = { ...CARD.SCARE, STILL_S: 1, LUNGE_S: 1, REACT_S: 1 }`; `fillScare(m)` = start `'scare'`, offer tree, offer snowman. Update the existing reject assertion to `{ item: 'hat', from: 'B', reason: 'wrong' }`.

```js
it('rejects the snowman with reason "last" until the rest of a scare card is full', () => {
  m.start('scare');
  expect(m.offerItem('snowman', 'S')).toBe('rejected');
  expect(calls.onReject[0]).toEqual({ item: 'snowman', from: 'S', reason: 'last' });
  expect(m.phase).toBe('building');
});
it('a scare card lunges after the still beat and captures at the reaction, with no countdown', () => {
  fillScare(m);
  expect(m.phase).toBe('scaring');
  expect(m.acceptsGestures).toBe(false);
  m.update(0.5);
  expect(calls.onLunge).toEqual([]);
  m.update(0.5);
  expect(calls.onLunge).toEqual([{ spot: expect.objectContaining({ id: 'c' }) }]);
  m.update(1); m.update(0.9);
  expect(calls.onCapture).toHaveLength(0);
  m.update(0.1);
  expect(m.phase).toBe('capturing');
  expect(calls.onCapture).toHaveLength(1);
  expect(calls.onLunge).toHaveLength(1);
  expect(calls.onCountdown).toEqual([]);
});
it('retake on a scare card scares again instead of counting down', () => {
  fillScare(m); m.update(3); m.captured();
  m.retake();
  expect(m.phase).toBe('scaring');
  m.update(1);
  expect(calls.onLunge).toHaveLength(2);
  expect(calls.onCountdown).toEqual([]);
});
it.each(['exit', 'newCard'])('%s during the scare cancels the lunge and the capture', (action) => {
  fillScare(m); m.update(0.5);
  m[action]();
  m.update(5);
  expect(calls.onLunge).toEqual([]);
  expect(calls.onCapture).toEqual([]);
});
it('a held snowman pose after the scare starts is ignored, not scolded', () => {
  fillScare(m);
  expect(m.offerItem('snowman', 'S')).toBe('ignored');
  expect(calls.onReject).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx vitest run src/card/CardMode.test.js` — expect FAIL.
- [ ] **Step 3: Implement** in `CardMode.js`: `#enterFinale()` (scaring vs celebrating; used by `offerItem` on completion and by `retake`, which keeps today's countdown path for other cards), `#updateScare()` called from `update`, a `#hasLunged` flag reset on entering `'scaring'`, and the reject reason. Keep the file ≤ 200 lines.
- [ ] **Step 4: Run** `npx vitest run src/card` — expect PASS (all old CardMode tests still green).
- [ ] **Step 5: Commit**

```bash
git add src/card/CardMode.js src/card/CardMode.test.js
git commit -m "feat(card): scaring phase snaps the photo at the reaction"
```

---

### Task 4: `lunge` motion

**Files:**
- Modify: `src/items/motions.js`
- Test: `src/items/motions.test.js`

**Interfaces:**
- Produces: `startLunge(state: ItemState, opts: { from: {x,y,z}, to: {x,y,z}, peakScale: number, timing: { LUNGE_S, HOLD_S, RETURN_S } }): void`, exported from `motions.js`. Copies `from` and `to` into plain `{x,y,z}` (callers may pass live `Vector3`s). Sets `state.motion = 'lunge'` and `state.lunge = { age: 0, from, to, baseSize, peakSize: baseSize × peakScale, timing }`, where `baseSize` is the running lunge's `baseSize` if one is in progress, else `state.size` — so a restart never compounds.
- Produces: `MOTIONS.lunge` — `minLift: () => 0`. Step: `0 → LUNGE_S` ease (`easeOutBack` from `utils/math.js`) position `from → to` and `state.size` `baseSize → peakSize`; hold at `to` until `LUNGE_S + HOLD_S`; then over `RETURN_S` ease back to `state.target()` (x, y) and `from.z`, size back to `baseSize`; at the end set `state.motion = 'fly'`, `state.landed = true`, `state.flight = world.flyS`, and delete `state.lunge`, so the item stays pinned on its spot.
- Produces: `ItemState` typedef documents `lunge?`.

- [ ] **Step 1: Write the failing tests** (`describe('lunge motion')`). Start from a pinned state (`motion: 'fly'`, `landed: true`, `target: () => ({ x: 3, y: -2 })`, `size: 1`, object at `(3, -2, 0.5)`), call `startLunge(state, { from: obj.position, to: { x: 5, y: 0, z: 0 }, peakScale: 4, timing: { LUNGE_S: 1, HOLD_S: 1, RETURN_S: 1 } })`, and step `MOTIONS[state.motion]` with `dt = 0.05` and `world.flyS = 0.6`. Assert with `toBeCloseTo(…, 2)`:

```js
it('grows to the peak at the lunge point after LUNGE_S', () => { /* 1 s → position (5, 0), state.size 4 */ });
it('holds at the peak until HOLD_S is over', () => { /* 1.9 s → still (5, 0), size 4 */ });
it('returns to its spot at its base size and pins there as fly', () => {
  /* 3.05 s → position (3, -2, 0.5), size 1, motion 'fly', landed true, lunge undefined */
});
it('restarting mid-lunge keeps the original base size', () => {
  /* 1 s (size 4), startLunge again → state.lunge.baseSize 1, peakSize 4 */
});
```

- [ ] **Step 2: Run** `npx vitest run src/items/motions.test.js` — expect FAIL.
- [ ] **Step 3: Implement** `startLunge` and `MOTIONS.lunge` (a `lungeStep` helper ≤ 40 lines). Motions only touch `obj.position` and `state`; the size change goes through `state.size`, which `ItemManager#applyLook` already reads.
- [ ] **Step 4: Run** `npx vitest run src/items` — expect PASS.
- [ ] **Step 5: Commit**

```bash
git add src/items/motions.js src/items/motions.test.js
git commit -m "feat(items): lunge motion for the surprise snowman"
```

---

### Task 5: Angry snowman, roar, screen shake (visual — `agy` if installed)

**Files:**
- Modify: `src/items/builders/snowman.js`
- Modify: `src/audio/Sfx.js`
- Modify: `src/card-mode.css`

**Interfaces:**
- Produces: builder contract addition — the snowman group exposes optional `userData.setAngry(isAngry: boolean)`. Angry: two slanted black brows over the eyes, the coal smile flipped to an open frown, both stick arms raised high, pupils fixed staring forward (no jiggle). Not angry: today's look exactly. The existing `tick` reads a closure flag; no per-frame allocation.
- Produces: `sfx.play('roar')` — a new `RECIPES.roar`: ~0.6 s low growl (sawtooth sliding down from ~160 Hz, plus a noise `whoosh`), built only from the existing `arpeggio` / `whoosh` primitives; its numbers as module-level constants.
- Produces: CSS class `scare-shake` on `#scene` — ~0.4 s shake keyframes (translate only, a few px), in `card-mode.css`. It moves the canvas element only, so the photo's pixels are unaffected.

- [ ] **Step 1:** Check `command -v agy`. If present, brief it with the three bullets above (these files only); otherwise implement directly.
- [ ] **Step 2: Verify** `npm run check` passes (builders and Sfx have no unit tests; this proves nothing broke).
- [ ] **Step 3: Commit**

```bash
git add src/items/builders/snowman.js src/audio/Sfx.js src/card-mode.css
git commit -m "feat: angry snowman look, roar sound and scare shake"
```

---

### Task 6: Wire the scare in the card hooks

**Files:**
- Modify: `src/app/createCardHooks.js`
- Modify: `src/app/messages.js`
- Modify: `src/main.js` (one existing line only)
- Modify (tuning only): `src/config.js`

**Interfaces:**
- Consumes: `onReject` `reason`, `onLunge({ spot })`, phase `'scaring'` (Task 3); `startLunge` (Task 4); `userData.setAngry`, `'roar'`, `.scare-shake` (Task 5); `CARD.SCARE` (Task 1); `replay(el, className, all)` from `ui/hudHelpers.js`.
- Produces: `MESSAGES.cardLast(emoji: string) => string` — `` `The ${emoji} is saving itself for last… 😏` ``.
- Produces: `createCardHooks` dep `shakeTarget: HTMLElement` (main.js passes `shakeTarget: dom.canvas` on the existing `backdrop, bgVideo: …` line).
- Behaviour:
  - `onPlace` keeps the object `items.place(...)` returns in a `Map` spot id → object (cleared in `onReset`).
  - `onReject` shows `MESSAGES.cardLast(catalog[item].emoji)` when `reason === 'last'`, else today's `cardWrong`.
  - `onPhase('scaring')` (only when `isNew`): the `last` spot's object `userData.setAngry?.(true)`. `onPhase` of `'preview'`, `'building'` or `'off'`: `setAngry?.(false)` on it if it still exists.
  - `onLunge({ spot })`: `startLunge(obj.userData.state, { from: obj.position, to: stage.cardToWorld(SCARE.PEAK_POINT), peakScale: SCARE.PEAK_SCALE, timing: SCARE })`; `sfx.play('roar')`; `replay(shakeTarget, 'scare-shake', ['scare-shake'])`.
  - `'scaring'` does not call `celebrate` and does not show `MESSAGES.smile`.
  - Put the scare pieces in a `scareHooks(deps, placed)` function in the same file; file stays ≤ 200 lines.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Verify** `npm run check` — expect PASS.
- [ ] **Step 3: Browser check** (`npm run dev`, keyboard mode, `C` → Surprise!):
  - Snowman key first → tumbles off with the "saving itself for last" toast.
  - Fill the rest, then the snowman → it lands, ~0.6 s still, turns angry, lunges with roar + shake, the photo snaps, it returns; the preview shows the big snowman on the right with the face area clear.
  - Retake → scares again; retake quickly (while it is still returning) → it does not grow bigger than the first time.
  - Hide me mid-scare → no second roar.
  - Classic, Cozy, Party unchanged (countdown still runs).
  - Repeat at a portrait window size; download the PNG and look at it.
  - Tune `CARD.SCARE.PEAK_POINT` / `PEAK_SCALE` until the snowman fills the right side without covering `FACE_ZONE`; re-run `npx vitest run src/card` after tuning.
- [ ] **Step 4: Commit**

```bash
git add src/app/createCardHooks.js src/app/messages.js src/main.js src/config.js
git commit -m "feat(card): Surprise! snowman lunges and the photo catches the reaction"
```

---

### Task 7: Docs and full verification

**Files:**
- Modify: `AGENTS.md`

- [ ] **Step 1: Update AGENTS.md:** the `CardMode.js` line adds the scare path ("scare cards: building → scaring → capturing → preview"); `templates.js` says four layouts (Classic, Cozy, Party, Surprise!); the "Add a card layout" recipe mentions `finale: 'scare'` + one `last` spot as the final spot; the `motions.js` line lists the lunge; the Card Mode data-flow block notes that a scare card replaces celebrate + countdown with the scare (`onLunge`, capture at the reaction).
- [ ] **Step 2: Run** `npm run check` — expect PASS.
- [ ] **Step 3: Run** `npm run test:e2e` — expect PASS (the smoke journey picks the first layout, so it is unchanged).
- [ ] **Step 4: Commit**

```bash
git add AGENTS.md
git commit -m "docs: Surprise! card in AGENTS.md"
```
