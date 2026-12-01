# 🎯 Gesture Rush — design

## Intent

A game mode beside free play and Card Mode. A target pops up ("Make a 🎁 ✌️"); the player makes
that gesture before its timer runs out. 60-second rounds, chase your best score. Solo.
Success: a party guest who has never seen the app can play a round with no explanation, and wants
to play again to beat their score.

## Decided with you

| Topic | Decision |
|---|---|
| Game | Gesture Rush: hit the shown target gesture before its timer runs out |
| Players | Solo |
| Round | 60-second timer |
| End | Score + best score (saved in this browser), Play again / Back |
| Target shows | Item **and** its gesture (🎁 ✌️) |
| Wrong gesture | Streak resets to x1, buzz; no points lost, the target stays |
| Difficulty | Per-target time limit shrinks as the streak grows; a miss relaxes it |
| Bonus | Rare golden targets: 🫶 hand heart or 🙌 two-palm blizzard, 3× points |
| Input | Through the existing Actions (keyboard plays too) |
| On hit | The real 3D item pops at your hand with sparkles, melts after ~2 s; "+300" floats up |
| View | Snowy scene, small camera window in the corner (free-play look) |

## Goals / non-goals / anti-goals

- **Goals:** instantly understandable, fair to held poses, works with keyboard only, fun in 60 s.
- **Non-goals:** multiplayer, online leaderboard, photo of the result, new gestures.
- **Anti-goals:** a mode that punishes the player for tracker flicker or for still holding the
  pose they just scored with; breaking free play or Card Mode.

## Approaches

1. **Through Actions (picked).** A pure `game/` module receives the `spawn` / `hearts` /
   `blizzard` Actions the app already makes, the same detour Card Mode takes. Keyboard plays for
   free, heart/blizzard detection is reused, everything is unit-testable. Cost: the existing
   0.35 s hold before a gesture fires.
2. **Raw gesture per frame.** Snappier, but keyboard can't play, heart/blizzard logic would be
   duplicated, and flicker could misfire. Rejected.

## Rules (my calls, tunable in `config.js` → `GAME`)

- **Round:** 3-2-1-Go countdown (reuses `Countdown`), then 60 s of play, then results.
- **Targets:** the 6 item gestures, never the same one twice in a row.
- **Bonus:** ~15% chance per new target, not in the first 5 s, at least 8 s apart (the blizzard
  has a 6 s cooldown in the interpreter, so a blizzard target must always be reachable).
- **Time limit per target:** 3.0 s at streak 0, −0.15 s per streak step, floor 1.2 s.
  Running out = miss: streak resets, a new target appears.
- **Points per hit:** `(100 + up to 100 speed bonus) × streak multiplier × (3 if bonus)`.
  Multiplier: x1, x2 from streak 3, x3 from 6, x4 from 10.
- **Wrong gesture:** another item spawn → streak resets, target stays, "boop".
  **Held-pose grace:** a repeat of the item you just hit, within 1.5 s (> the 1.4 s repeat), is
  ignored, not scolded (same idea as Card Mode's `REPLACE_GRACE_S`).
  Hearts / blizzard / melt when they aren't the target are ignored (not wrong): they are
  two-hand moves, too easy to make by accident.
- **Results:** score, best score (new best → cheer + "New best! 🏆"), hits, longest streak.
  Buttons: Play again, Back to free play. Best score lives in `localStorage`, wrapped in
  try/catch; a private window just has no best.

## Getting in and out

- Start screen: new **🎯 Gesture Rush** button (starts the camera, then the game).
- HUD (top right): **🎯 Play Rush** ↔ **✖ Exit game**; hidden while a card is open, and the card
  button is hidden while a game runs. The two modes never overlap.
- Keys: **G** starts a round, **Esc** leaves it (Esc already leaves a card).
- Starting a round melts any free-play items; the legend hides (the target already shows the
  gesture).

## What you see (snowy scene)

```
 ┌───────────────────────────────────────────────┐
 │ [cam]        1200   🔥 x3   0:42  [✖ Exit game]│
 │                                               │
 │                 Make a 🎁                     │
 │                    ✌️          +300 ↑         │
 │              [██████░░░░░░]                   │
 │                                               │
 │   🎄  (3D items pop at your hand, then melt)  │
 └───────────────────────────────────────────────┘
```
Bonus targets get a gold card: "BONUS ×3 — Make a 🫶".

## Structure (follows AGENTS.md)

- `src/game/RushGame.js` — pure phase machine `off → countdown → playing → results`, hooks like
  `CardMode` (`onPhase`, `onTarget`, `onHit`, `onWrong`, `onTimeout`, `onCountdown`, `onEnd`).
  `offerAction(action)` returns `'hit' | 'wrong' | 'ignored'`. `update(dt)`.
- `src/game/rushScoring.js` — pure: multiplier, time limit, points.
- `src/game/rushTargets.js` — pure target picking with an injected `rng`.
- Each with a `*.test.js`. `game/` imports only `config`, `utils` and itself (like `card/`).
- `src/app/createGameHooks.js` — hits spawn short-lived 3D items + bursts + sound; HUD updates.
- `src/app/bestScore.js` — localStorage read/write behind try/catch.
- `src/ui/GameHud.js`, `src/ui/GameResults.js` — DOM only; `src/game-mode.css`.
- `ItemManager.spawn(kind, at, { lifetimeS })` — optional short lifetime for game items.
- `createActionHandler`: `spawn` / `hearts` / `blizzard` go to `game.offerAction` while a round
  is playing (hearts/blizzard still play their effect on a bonus hit); new `gameStart` /
  `gameExit` actions; `keyboard.js` gains G; `types.js`, `messages.js`, `index.html` legend and
  `AGENTS.md` updated.

## Left to the builder

Exact CSS, animation timings, wording of toasts, sound choice per event (reuse existing recipes).
