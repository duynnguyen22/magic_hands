# Surprise! Crack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the Surprise! snowman's lunge peaks, the card border cracks from the impact point (cracks grow, chips fall, a glass-crack sound plays), and the finished crack is in the photo.

**Architecture:** A pure, seeded crack pattern in card space (`card/crackPattern.js`) is painted by a Canvas 2D painter (`card/paintCrack.js`) that `paintCardFrame` calls when given a `crack` state, so the live overlay and the exported photo draw the same crack. `CardMode` fires a new `onCrack` hook at the lunge's peak; `createCardHooks` starts the overlay's crack animation and the sound, and clears the crack when a scare, a card or Card Mode starts over.

**Tech Stack:** Plain JS ES modules, Canvas 2D, three.js (untouched here), Vitest, WebAudio (`Sfx`).

**Spec:** `docs/superpowers/specs/2026-12-10-surprise-crack-design.md`

## Global Constraints

- `card/` imports only `config`, `utils` and itself (Canvas 2D allowed, no DOM ids, no three.js).
- Files ≤ 200 lines, functions ≤ 40 lines; JSDoc on every export; tuning numbers in `config.js` (`CARD.SCARE.CRACK`).
- Failing test first for every logic change (`crackPattern`, `photoCrack`, `CardMode.onCrack`).
- The crack stays outside `CARD.FACE_ZONE` (`{ x0: 0.28, x1: 0.72, y0: 0.12, y1: 0.68 }`) and inside the card (0..1).
- One fixed seed: the screen, the photo and the tests show the same crack.
- Only Surprise! (`template.finale === 'scare'`) cracks; Classic, Cozy and Party photos are unchanged.
- Visual work (crack line style, chips, the `crack` sound) is done with `agy -p "<brief>" --mode accept-edits`; the implementer reviews agy's diff and fixes by hand if it is poor.
- `main.js` and `ItemManager.js` are not touched.
- Commits stage files by name (never `git add -A`), end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Never commit `factory/` or `.claude/`.
- Done = `npm run check` passes; `npm run test:e2e` passes after Task 4.

## Review Focus

1. Hide me toggled after the impact: the crack stays and the sound does not replay (`onPhase` re-announces the phase with `isNew` false). Browser check in Task 4.
2. Retake: the border is whole during the new still beat and cracks again at the new impact, sound included. CardMode test in Task 2; browser check in Task 4.
3. Exit or New card during the scare, before the impact: no crack, no sound; after the impact, the next card's border is whole. CardMode test in Task 2; clearing in Task 4.
4. A window resize after the impact: the crack is still painted (`overlay.show` re-sizes the canvas and repaints, so the crack state must live on the overlay, not the canvas). Browser check in Task 4.
5. A name edit in the preview: the re-lettered photo keeps the crack, and Classic/Cozy/Party photos never get one. `photoCrack` test in Task 1; wiring in Task 3.

---

### Task 1: Crack pattern (pure) and its config

**Files:**
- Modify: `src/config.js` (inside `CARD.SCARE`, after `PEAK_POINT`)
- Create: `src/card/crackPattern.js`
- Test: `src/card/crackPattern.test.js`

**Interfaces:**
- Produces:
  - `CARD.SCARE.CRACK`, frozen: `{ SEED: 1225, ORIGIN: { x: 0.97, y: 0.55 }, BRANCHES: 7, SEGMENTS: 4, MAX_LEN: 0.26, JITTER: 0.35, FORK_CHANCE: 0.4, CHIPS: 4, CHIP_SIZE: 0.03, GROW_S: 0.15, CHIP_FALL_S: 0.6 }`. Comment each value (lengths in card-space units; `JITTER` in radians per segment; `GROW_S` / `CHIP_FALL_S` seconds).
  - `/** @typedef {{ x: number, y: number }} CardPoint */`
  - `/** @typedef {{ lines: CardPoint[][], chips: CardPoint[][] }} CrackPattern */`
  - `/** @typedef {{ progress: number, fallS: number }} CrackState */` — `progress` 0..1 of the crack's growth; `fallS` seconds since the impact (chips fall while `fallS < CHIP_FALL_S`; `Infinity` = settled).
  - `crackPattern(crack = CARD.SCARE.CRACK, faceZone = CARD.FACE_ZONE): CrackPattern`
  - `photoCrack(template): CrackState | null` → `{ progress: 1, fallS: Infinity }` when `template.finale === 'scare'`, else `null`.

- [ ] **Step 1: Write the failing tests** in `src/card/crackPattern.test.js`:

```js
import { describe, expect, it } from 'vitest';
import { CARD } from '../config.js';
import { CARD_TEMPLATES } from './templates.js';
import { crackPattern, photoCrack } from './crackPattern.js';

const { CRACK } = CARD.SCARE;
const inFace = ({ x, y }, z = CARD.FACE_ZONE) => x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1;
const allPoints = (p) => [...p.lines.flat(), ...p.chips.flat()];

describe('crackPattern', () => {
  it('is the same crack every time (fixed seed)', () => {
    expect(crackPattern()).toEqual(crackPattern());
  });
  it('a different seed gives a different crack', () => {
    expect(crackPattern({ ...CRACK, SEED: CRACK.SEED + 1 })).not.toEqual(crackPattern());
  });
  it('has BRANCHES main lines starting at the impact point, each with at least 2 points', () => {
    const { lines } = crackPattern();
    const main = lines.filter((l) => l[0].x === CRACK.ORIGIN.x && l[0].y === CRACK.ORIGIN.y);
    expect(main).toHaveLength(CRACK.BRANCHES);
    for (const line of lines) expect(line.length).toBeGreaterThanOrEqual(2);
  });
  it('every fork starts on a point of another line', () => {
    const { lines } = crackPattern();
    const points = new Set(lines.flatMap((l) => l.map((p) => `${p.x},${p.y}`)));
    for (const line of lines) expect(points.has(`${line[0].x},${line[0].y}`)).toBe(true);
  });
  it('stays on the card and out of the face zone', () => {
    for (const p of allPoints(crackPattern())) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1);
      expect(inFace(p)).toBe(false);
    }
  });
  it('has CHIPS chips, each a polygon of at least 3 points', () => {
    const { chips } = crackPattern();
    expect(chips).toHaveLength(CRACK.CHIPS);
    for (const chip of chips) expect(chip.length).toBeGreaterThanOrEqual(3);
  });
});

describe('photoCrack', () => {
  it('a scare card photo has the finished, settled crack', () => {
    expect(photoCrack(CARD_TEMPLATES.surprise)).toEqual({ progress: 1, fallS: Infinity });
  });
  it.each(['classic', 'cozy', 'party'])('a %s photo has no crack', (id) => {
    expect(photoCrack(CARD_TEMPLATES[id])).toBeNull();
  });
});
```

(Check the three non-scare template ids in `src/card/templates.js` and use the real ones if they differ.)

- [ ] **Step 2: Run and see it fail.** `npx vitest run src/card/crackPattern.test.js` → FAIL (module not found).

- [ ] **Step 3: Add `CARD.SCARE.CRACK` to `src/config.js` and implement `crackPattern` / `photoCrack` in `src/card/crackPattern.js`.**
  Approach: `seededRng(crack.SEED)` (from `utils/seededRng.js`). Main branches fan from `ORIGIN` into the card: base angles spread evenly over the half-circle that points away from the right edge (up the border, into the picture, down the border), each walked `SEGMENTS` steps of `MAX_LEN / SEGMENTS` (scaled by `0.6 + 0.4 * rng()`), turning by `±JITTER * rng()` per step. A step that would leave the card or enter `faceZone` ends the line before that point. After each main line, with chance `FORK_CHANCE`, add one fork starting at one of its inner points (shorter: 2 segments). Chips: `CHIPS` small triangles (side ≈ `CHIP_SIZE`) on the border band near `ORIGIN` (x in `[1 - 2 * CHIP_SIZE, 1]`, y within ±0.08 of `ORIGIN.y`). Round coordinates to 4 decimals so equality is exact. Return frozen arrays.

- [ ] **Step 4: Run and see it pass.** `npx vitest run src/card/crackPattern.test.js` → PASS; `npx vitest run src/card` → all pass.

- [ ] **Step 5: Commit.**

```bash
git add src/config.js src/card/crackPattern.js src/card/crackPattern.test.js
git commit -m "feat(card): seeded crack pattern for the Surprise! impact"
```

---

### Task 2: `CardMode.onCrack` at the lunge's peak

**Files:**
- Modify: `src/card/CardMode.js` (`CardHooks` typedef, `#enterFinale`, `#updateScare`)
- Test: `src/card/CardModeCrack.test.js` (new file: `CardMode.test.js` is already 235 lines)

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: hook `onCrack?: (e: { spot: Spot }) => void` (the `last` spot), fired once per scare at scare time `lungeAt + SCARE.LUNGE_S`, where `lungeAt` is the existing `#lungeAtS`. Capture time is unchanged (`lungeAt + LUNGE_S + REACT_S`).

- [ ] **Step 1: Write the failing tests** in `src/card/CardModeCrack.test.js`. Copy the `SCARE_FIXTURE`, `FIXTURE`, `TIMING` (`FLY_S: 1`, `SCARE: { ...CARD.SCARE, STILL_S: 1, LUNGE_S: 1, REACT_S: 1 }`), `recordingHooks` (add `onCrack`) and `fillScare` helpers from `CardMode.test.js`. With that timing the first scare lunges at 2 s, cracks at 3 s and captures at 4 s.

```js
it('cracks once at the lunge peak, before the capture', () => {
  fillScare(m);
  m.update(2.9);
  expect(calls.onCrack).toEqual([]);
  m.update(0.1);
  expect(calls.onCrack).toEqual([{ spot: expect.objectContaining({ id: 'c' }) }]);
  expect(calls.onCapture).toEqual([]);
  m.update(0.5);
  expect(calls.onCrack).toHaveLength(1);
});
it('one huge frame still fires lunge, crack and capture, in that order', () => {
  const order = [];
  m = new CardMode({
    hooks: { onLunge: () => order.push('lunge'), onCrack: () => order.push('crack'), onCapture: () => order.push('capture') },
    templates: { scare: SCARE_FIXTURE }, timing: TIMING,
  });
  fillScare(m);
  m.update(10);
  expect(order).toEqual(['lunge', 'crack', 'capture']);
});
it('retake cracks again at STILL_S + LUNGE_S', () => {
  fillScare(m);
  m.update(4);
  m.captured();
  m.retake();
  m.update(1.9);
  expect(calls.onCrack).toHaveLength(1);
  m.update(0.1);
  expect(calls.onCrack).toHaveLength(2);
});
it.each(['exit', 'newCard'])('%s before the impact cancels the crack', (action) => {
  fillScare(m);
  m.update(2.5);
  m[action]();
  m.update(5);
  expect(calls.onCrack).toEqual([]);
});
it('a card without a scare finale never cracks', () => {
  m.start('fixture');
  m.offerItem('tree', 'A');
  m.offerItem('star', 'B');
  m.update(10);
  expect(calls.onCrack).toEqual([]);
});
```

- [ ] **Step 2: Run and see it fail.** `npx vitest run src/card/CardModeCrack.test.js` → FAIL (no `onCrack` calls).

- [ ] **Step 3: Implement.** Add `onCrack` to the `CardHooks` typedef; a `#hasCracked = false` field reset in `#enterFinale` next to `#hasLunged`; in `#updateScare`, after the lunge check and before the capture check, fire `onCrack` once when `#elapsedS >= #lungeAtS + LUNGE_S`. Keep `CardMode.js` ≤ 200 lines (it is 193; reuse the `spot` lookup the lunge already does, e.g. a `#lastSpot()` helper replacing the inline `find`).

- [ ] **Step 4: Run and see it pass.** `npx vitest run src/card` → all pass (the existing scare tests too).

- [ ] **Step 5: Commit.**

```bash
git add src/card/CardMode.js src/card/CardModeCrack.test.js
git commit -m "feat(card): CardMode fires onCrack at the lunge peak"
```

---

### Task 3: Paint the crack, and keep it in the photo

**Files:**
- Create: `src/card/paintCrack.js` (made with agy, reviewed by the implementer)
- Modify: `src/card/paintCardFrame.js` (new `crack` option), `src/card/composeCard.js` (`frameCard` passes `crack`), `src/app/CardExport.js` (`#letter` passes `photoCrack(template)`)

**Interfaces:**
- Consumes: `crackPattern`, `photoCrack`, `CrackState` (Task 1); `CARD.SCARE.CRACK.CHIP_FALL_S`.
- Produces:
  - `paintCrack(ctx, w, h, pattern: CrackPattern, state: CrackState): void` — card space → canvas px is `x * w`, `y * h`.
  - `paintCardFrame(ctx, w, h, template, { …, crack = null })` where `crack: CrackState | null`; when not null it calls `paintCrack(ctx, w, h, crackPattern(), crack)` right after the frame band and before the title and ribbon.
  - `frameCard(base, template, { name, date, crack = null, createCanvas })` passes `crack` through.
  - `CardExport#letter` calls `frameCard(photo, template, { name, date, crack: photoCrack(template) })`.

- [ ] **Step 1: Wire the option (no visuals yet).** Add the `crack` option to `paintCardFrame` and `frameCard` and the `photoCrack` call in `CardExport#letter`, with a stub `paintCrack` that draws plain 2-px dark lines along `pattern.lines` up to `progress` of each line's length. Update the JSDoc `@param` of both functions.

- [ ] **Step 2: Run the suite.** `npm run check` → all tests pass, build OK.

- [ ] **Step 3: Make the crack look right with agy.** From the repo root run `agy -p "<brief>" --mode accept-edits` with a brief limited to `src/card/paintCrack.js`, covering:
  - Lines: a dark core (`rgba(10, 12, 30, 0.85)`-ish) with a thin light edge offset by ~1 px (glassy highlight), width scaled to the canvas (`≈ 0.004 * w` core), round joins; main lines thicker than forks.
  - Growth: each line drawn to `progress` of its length (a partial last segment, not whole segments).
  - Chips: each chip's place is painted as a dark gap; while `state.fallS < CHIP_FALL_S` the chip itself (filled with a light frame colour) is also drawn falling (gravity, a little spin, fading out); at `fallS >= CHIP_FALL_S` only the gaps remain.
  - Pure Canvas 2D, no imports outside `config` / `utils` / `card`, file ≤ 200 lines, functions ≤ 40, module constants `UPPER_SNAKE_CASE` with comments, JSDoc on the export.
  Review agy's diff; fix by hand if it is poor.

- [ ] **Step 4: Run the suite.** `npm run check` → pass.

- [ ] **Step 5: Commit.**

```bash
git add src/card/paintCrack.js src/card/paintCardFrame.js src/card/composeCard.js src/app/CardExport.js
git commit -m "feat(card): paint the Surprise! crack on the frame and in the photo"
```

---

### Task 4: Crack the live card at the impact

**Files:**
- Modify: `src/ui/CardOverlay.js` (`crack()`, `clearCrack()`, the crack in `#repaint`), `src/app/createCardHooks.js` (`onCrack`, clearing), `src/audio/Sfx.js` (`RECIPES.crack`, made with agy)

**Interfaces:**
- Consumes: `onCrack` (Task 2); `paintCardFrame`'s `crack` option (Task 3); `CARD.SCARE.CRACK.GROW_S`, `CHIP_FALL_S`.
- Produces:
  - `CardOverlay.crack(): void` — starts the crack now: every animation frame repaints with `{ progress: clamp(elapsedS / GROW_S, 0, 1), fallS: elapsedS }` until `elapsedS ≥ max(GROW_S, CHIP_FALL_S)`, then rests at `{ progress: 1, fallS: Infinity }`. With reduced motion it goes straight to the resting state. Uses the existing injected `animation` (`now`, `requestFrame`, `reducedMotion`) and its own id counter, separate from the title drop's, so the two animations don't stop each other.
  - `CardOverlay.clearCrack(): void` — no crack on the next paint; stops a running crack animation.
  - The crack state lives on the overlay and survives `show()` (resize) and `setName()`; `hide()` does not clear it.
  - `createCardHooks`: `onCrack` → `overlay.crack()` and `sfx.play('crack')`. In `onPhase`, when `isNew` and the phase is `'building'`, `'scaring'` or `'off'`, call `overlay.clearCrack()` (before the `'off'` early return).
  - `RECIPES.crack`: a short (~0.25 s) bright crack: a sharp noise burst plus a falling high ping (use the existing `whoosh` / `arpeggio` helpers; constants at the top of `Sfx.js`).

- [ ] **Step 1: Implement the overlay and the hooks.** Keep `CardOverlay.js` ≤ 200 lines; if it passes 200, move `windowAnimation` and the `TitleAnimation` typedef to `src/ui/frameAnimation.js` and import it.

- [ ] **Step 2: Make the sound with agy.** `agy -p "<brief>" --mode accept-edits`, brief limited to adding `RECIPES.crack` in `src/audio/Sfx.js` (values above). Review the diff.

- [ ] **Step 3: Run the suite and the smoke tests.** `npm run check` → pass. `npm run test:e2e` → 4/4 pass.

- [ ] **Step 4: Commit.**

```bash
git add src/ui/CardOverlay.js src/app/createCardHooks.js src/audio/Sfx.js
git commit -m "feat(card): the Surprise! border cracks live at the impact"
```

(Add `src/ui/frameAnimation.js` to the `git add` if Step 1 created it.)

- [ ] **Step 5: Browser check (controller; subagents have no browser).** Play Surprise! with the keyboard at 1280×800 and 600×900 and check: the crack grows at the impact, chips fall, the photo shows the settled crack with gaps; Review Focus 1–5 (hide me after the impact, retake, exit before the impact, resize after the impact, name edit in the preview); no console errors. Tune `CARD.SCARE.CRACK` if the crack is too small, too big, or reaches the face zone; commit any tuning as `fix(card): tune the Surprise! crack`.

---

### Task 5: Docs

**Files:**
- Modify: `AGENTS.md`

- [ ] **Step 1: Update AGENTS.md.**
  - Architecture `card/` list: `crackPattern.js` (pure: the seeded crack in card space; `photoCrack(template)`), `paintCrack.js` (Canvas 2D: draws a crack at a growth fraction, chips falling or settled).
  - `CardMode.js` line and the "A scare card…" data-flow paragraph: `onCrack({ spot })` at the lunge's peak (`lungeAt + LUNGE_S`), before the capture; the overlay cracks live, and `CardExport` re-letters the photo with the settled crack (`photoCrack`).
  - Testing rule 20: add `crackPattern` to the pure-module test list.
- [ ] **Step 2: Run** `npm run check` → pass.
- [ ] **Step 3: Commit.**

```bash
git add AGENTS.md
git commit -m "docs: the Surprise! crack in AGENTS.md"
```
