# 🎯 Gesture Rush Implementation Plan

**Goal:** A 60-second solo game: make the shown target gesture before its timer runs out.

**Architecture:** A pure phase machine (`game/RushGame`) receives the existing `spawn` /
`hearts` / `blizzard` Actions, the same detour Card Mode takes. App hooks turn its events into
3D items, sound and DOM updates.

**Tech Stack:** plain JS modules, three.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-gesture-rush-design.md`

## Global Constraints

- AGENTS.md rules: files ≤ 200 lines, functions ≤ 40, `#private`, frozen tables, tuning in `config.js → GAME`.
- `game/` imports only `config`, `utils` and itself.
- User-facing text in `app/messages.js`; `npm run check` passes.

## Review Focus

1. A held pose re-firing every 1.4 s after a hit must not count as wrong (1.5 s grace).
2. Two-hand moves that aren't the target must be ignored, not scolded.
3. Esc / G while a card is open, or C while a game runs, must not mix the modes.
4. `localStorage` throwing (private window) must not break the results screen.
5. Exiting mid-countdown or mid-round leaves no HUD, timers or items behind.

---

### Task 1: Pure game logic

**Files:** `src/config.js` (`GAME`), `src/game/rushScoring.js`, `src/game/rushTargets.js`,
`src/game/RushGame.js`, each with a `*.test.js`.

- `multiplierFor(streak)`: 1, 2 from 3, 3 from 6, 4 from 10.
- `timeLimitS(streak)`: `max(1.2, 3.0 − 0.15·streak)`.
- `pointsFor({ remainingS, limitS, streak, isBonus })`: `round((100 + 100·remainingS/limitS) × mult × (3 if bonus))`.
  The streak passed in is the one after the hit counts.
- `pickTarget({ previous, elapsedS, lastBonusS, rng })` → `{ kind: 'item', item } | { kind: 'hearts' | 'blizzard' }`.
- `RushGame` hooks: `onPhase, onCountdown, onTarget, onHit, onWrong, onTimeout, onEnd`.
  `start()`, `exit()`, `offerAction(action)` → `'hit' | 'wrong' | 'ignored'`, `update(dt)`.
  Getters: `phase`, `isPlaying`, `isActive`.

### Task 2: Actions and keyboard

`gameStart` / `gameExit` Actions (`types.js`), G key, Esc → `cardExit` and `gameExit` both
(each is a no-op when its mode is off). The `createActionHandler` detour while `game.isPlaying`.
`ItemManager.spawn(kind, at, { lifetimeS })`. Tests in `keyboard.test.js` and `createActionHandler.test.js`.

### Task 3: UI and wiring

`ui/GameHud.js` (score, streak, timer, target card, "+N" pop), `ui/GameResults.js`,
`app/createGameHooks.js`, `app/bestScore.js`, `game-mode.css`, `index.html` markup and
`main.js` wiring (`game.update(dt)` in the loop).

### Task 4: Docs and verification

Legend + key hints in `index.html`, `AGENTS.md`. Then `npm run check` and a browser run in keyboard mode.
