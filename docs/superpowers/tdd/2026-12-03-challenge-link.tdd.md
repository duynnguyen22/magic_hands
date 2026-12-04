# TDD evidence: challenge links and the laptop-only screen

**Source plan:** [2026-12-03-product-test-launch.md](../plans/2026-12-03-product-test-launch.md), Week 1
(Phase 1: challenge link and phone gate).
**Branch:** `feature/challenge-link` (from `main` at `a0f4053`). **Runner:** Vitest via `npm test`.

## Scope of this run

Done: the Week 1 tasks that are code in this repo.

- Seeded Rush rounds (`utils/seededRng.js`, `RushGame.start(seed)`).
- Challenge links in and out (`game/challenge.js`).
- The start banner, the results link with copy, and the laptop-only phone screen (`app/createChallengeFlow.js`,
  `app/deviceGate.js`, `ui/PhoneGate.js`).

Not done, because each needs accounts or services outside the repo:

- Vercel project and deploy.
- Supabase `events` table and the `track()` adapter, so `phone_gated` and the other funnel events aren't sent yet.
- The `api/c` and `api/og` link-preview functions.
- Testing on a real Windows laptop and in Firefox.

## User journeys (from the plan)

1. As a player who just finished Rush, I want to copy a link to my round, so that a friend can try to beat my score.
2. As a friend opening that link on a laptop, I want to see the score to beat and play the same targets, so that
   the comparison is fair.
3. As a friend opening it on a phone, I want to keep the challenge and send it to my laptop, so that the link
   isn't lost.

## Task report

| Plan task | Test target | RED evidence | GREEN evidence |
|---|---|---|---|
| Pure `utils/seededRng.js`, injected into Rush | `seededRng.test.js`, `RushGame.test.js` (seeds) | `951c467`: modules missing; `g.seed` undefined; same seed gave `['candy','hat',…]` vs `['tree','star',…]` | `e069eab`: 24 files, 234 tests passed |
| Pure `game/challenge.js` encode/decode, reject bad input | `challenge.test.js` | `951c467`: `Cannot find module './challenge.js'` | `e069eab` |
| `gameStart` carries a seed | `createActionHandler.test.js` | `951c467`: `start` not called with `77` | `e069eab` |
| Pure `deviceGate.js` | `deviceGate.test.js` | `951c467`: module missing | `e069eab` |
| Link for the round just played; who won | `challenge.test.js` (`challengeUrl`, `challengeOutcome`) | 3 failed: `challengeUrl / challengeOutcome is not a function` | `f303373`: 238 passed |
| G key and Play again replay the open challenge | `createActionHandler.test.js` | 1 failed: `start` not called with `55` | `4905ced`: 239 passed |
| Start banner, results link + copy with fallback, phone screen | `createChallengeFlow.test.js` | `4bb3f18`: module missing | `c20e7f1`: 25 files, 250 passed |
| Refactor: shared rng, RushGame ≤ 200 lines | whole suite | n/a | `5429851`: `npm run check` green. framePainters' old mulberry32 and `seededRng` gave identical values for 10,000 draws on seeds 7, 42, 0 and 123456 |
| DOM wiring (not unit-testable, AGENTS.md rule 23) | browser, keyboard mode | n/a | `9b99631`: see the browser checks below |

## Test specification

| # | What is guaranteed | Test | Type | Result |
|---|---|---|---|---|
| 1 | The same seed gives the same random sequence; different seeds give different ones; values stay in [0, 1) | `seededRng.test.js` | unit | PASS |
| 2 | Two Rush rounds with the same seed ask for the same 8 targets | `RushGame.test.js › the same seed asks for the same targets` | unit | PASS |
| 3 | A round with no seed gets a fresh one and reports it in `onEnd` | `RushGame.test.js › a round without a seed…` | unit | PASS |
| 4 | Score, seed and name survive a round trip through the URL; other query parameters don't interfere | `challenge.test.js` | unit | PASS |
| 5 | Tampered links (negative, decimal, over the cap, seed over 32 bits, extra junk) read as no challenge | `challenge.test.js › rejects a tampered link` (7 cases) | unit | PASS |
| 6 | Names are plain text, trimmed and capped at 24 characters; Vietnamese names keep their accents | `challenge.test.js › cleans the name` | unit | PASS |
| 7 | The share link drops the page's old query and hash | `challenge.test.js › challengeUrl` | unit | PASS |
| 8 | Won, tied or lost is judged against the friend's score | `challenge.test.js › challengeOutcome` | unit | PASS |
| 9 | Every way of starting Rush (button, G, Play again) replays an open challenge's seed | `createActionHandler.test.js` | unit (fakes) | PASS |
| 10 | Devices without a mouse or trackpad get the laptop-only screen unless the player tries anyway | `deviceGate.test.js` | unit | PASS |
| 11 | Banner, results link, outcome line, copy, copy fallback (link selected), phone screen with link and mailto, Try anyway | `createChallengeFlow.test.js` (10 tests) | unit (fakes) | PASS |

## Browser checks (`npm run dev`, keyboard mode)

- `/?c=840-z&n=Lan`: the start screen shows "Lan scored 840 in Gesture Rush. Beat it!" and the Rush button glows.
- A full 60 s round, with no hits, ends with "Lan still leads with 840. One more go?". The link is
  `http://localhost:5173/?c=0-z`, which keeps seed `z`.
- Challenge a friend shows "Link copied! Paste it to a friend", and the clipboard was written.
- With mobile emulation (`any-pointer: fine` is false), the laptop-only screen shows with the opening link and a
  `mailto:` whose body is that link. Try anyway hides it and leaves the start screen.
- `/` with no challenge shows no banner and no phone screen. There were no console errors.

## Coverage and known gaps

- **Coverage isn't measured.** The repo has no coverage tool, and adding `@vitest/coverage-v8` is a new
  dependency that AGENTS.md rule 18 says needs its own reason. Every new pure module and the flow have a
  test file. The DOM classes (`PhoneGate`, the `StartScreen` and `GameResults` additions) are checked in the
  browser, per rule 23.
- **Same seed, same targets only when hits come at the same moments.** Whether a bonus can appear depends
  on round time, so two players who hit at different moments can drift apart after the first bonus window
  (5 s in). The first targets always match. Fully identical rounds would need the target list drawn up
  front, which is a possible follow-up.
- **No real phone, Windows laptop, Firefox or camera was tested.** Gestures need a real camera (rule 23).
- **Analytics events aren't sent yet.** `track()` comes with the Supabase setup.
- **`main.js` is at exactly 200 lines**, the AGENTS.md limit. The next wiring change will need an extraction first.

## Merge evidence

RED, then GREEN, then refactor commits on `feature/challenge-link`: `951c467` (RED) → `e069eab` (GREEN)
→ `5429851` (refactor) → `f303373` (RED and GREEN, recorded in its message) → `4905ced` (same) → `4bb3f18`
(RED) → `c20e7f1` (GREEN) → `9b99631` (UI, checked in the browser). The final `npm run check` passed
25 files and 250 tests, and the build succeeded.
