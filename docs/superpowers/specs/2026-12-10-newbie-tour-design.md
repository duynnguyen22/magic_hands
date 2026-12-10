# Newbie screen tour — design (2026-12-10)

## Intent
First-time visitors land on a full-screen scene with a cheat sheet, four mode buttons and a gesture label, and
don't know where to start. A short spotlight tour names each part once, then stays out of the way.

## Goals / non-goals / anti-goals
- Goals: one tour, once per browser, replayable on demand; works in camera and keyboard mode; no new console noise.
- Non-goals: a tour inside Card Mode, Gesture Rush or the race; a tour on the phone gate; teaching the gestures
  themselves (the coach hints and Rush practice do that).
- Anti-goals: items spawning under the overlay because a hand was in view; the tour nagging on every visit.

## Constraints
AGENTS.md rules: pinned dependency with a reason, no CDN, files ≤ 200 lines, user text in `app/messages.js`,
third-party API behind one adapter, pure logic tested, `npm run check` green, e2e untouched or updated.

## Approaches
1. **driver.js 1.14.0** (MIT, ~5 KB gzipped, no deps, maintained): dimmed overlay with a cutout, popover placement,
   resize, Esc/arrow keys and focus handled. **Picked**: license and size fit; the reason goes in the commit.
2. Hand-rolled spotlight (~150 lines): no dependency, but we own placement, resize and keyboard handling.
   Rejected: more code to maintain for the same result.
3. Shepherd.js / Intro.js: AGPL-3.0 (or paid). Rejected on license.

## Decided
- **Trigger**: after the start screen closes (camera or keyboard), if `tourFlag` (a `browserFlag`,
  `whenBlocked: true`) is not set. The flag is set when the tour closes, however it closes.
- **Replay**: a ❓ HUD button beside the card buttons and the `?` key (`tourStart` Action from keyboard).
- **Steps** (five, `MESSAGES.tour`): cheat sheet → yard next-spot area → Card button → Rush + Daily buttons →
  Play together button. Keyboard mode text names the keys instead of gestures.
- **While open**: gesture/keyboard Actions are not dispatched (except the tour's own close), and the coach clock
  is not fed, so hints don't fire the moment the tour ends.
- **Shape**: `ui/Tour.js` is the only file that imports driver.js (adapter, like HandTracker). Pure
  `app/tourSteps.js` builds the step list from `{ keyboardOnly }` (tested). `app/createTourFlow.js` wires flag,
  start, replay button/key and the `tour_finished { step, completed }` event. `main.js` creates it.
- Legend (`index.html`), AGENTS.md updated; e2e: the tour must not block the existing journeys (they dismiss it
  or run with the flag preset).

## Left to the builder
Exact popover copy, driver.js theme overrides (a `tour.css` imported by `style.css`), where the ❓ button sits.
