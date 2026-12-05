# TDD evidence: Phase 3, leaderboard and 2-tap rating

**Source plan:** [2026-12-04-phase3-leaderboard-rating.md](../plans/2026-12-04-phase3-leaderboard-rating.md), from
the launch plan's Week 3 tasks.
**Branch:** `feature/leaderboard-rating` (stacked on `feature/first-30s` at `002a986`). **Runner:** Vitest via `npm test`.

## Scope of this run

Done:

- Gesture Rush leaderboard: the top 10 players (each name's best score) and your rank among players, with preset
  names like "Jolly Elf 42" and a 🎲 to reroll.
- The score is posted only for camera play. A round in which a key reached the game doesn't post.
- The server checks every score in `submit_score` against the maximum possible score for its hit count. It also
  checks the preset name and the env, and accepts at most 60 scores a minute across everyone.
- The 2-tap 😀😐🙁 rating after a Rush round, once per browser, sent as `rating_given {value}` to the `events`
  table.
- Challenge links carry the player's name. A reroll rebuilds the link.

Not done:

- Applying `supabase/migrations/20261204000000_leaderboard.sql` to the Supabase project. It needs the director's
  OK.
- A camera round against a real project (the rank line, a row in `scores`).

## User journeys

1. As a player, I want to see where my round puts me among my friends, so that I play another round to climb.
2. As a friend opening a challenge link, I want to see who sent it and how I compare on the board.
3. As the director, I want only scores a real hand could make on the board, so that the test isn't spoiled by a
   cheat or a keyboard.
4. As the director, I want a one-tap answer to "how was it?", so that I learn what players felt without a survey.

## Task report

| Plan task | Test target | RED evidence | GREEN evidence |
|---|---|---|---|
| Max possible score | `game/maxScore.test.js` | `b468b9c`: module missing | `a9ad3f3` (`4251473` makes the real-round sanity check score hits) |
| Preset names | `app/playerName.test.js` | `3d7408b`: module missing | `34cba51`: 21 tests |
| Migration kept in sync with config | `supabase/leaderboardSql.test.js` | `96354d3`: `ENOENT`, SQL file missing | `5d2fc4b`; `36cc6dc` compares the name pattern |
| Leaderboard client | `net/createLeaderboard.test.js` | `8730462`: module missing | `1545d8b` |
| Flow, round-end hook, challenge name, keyboard flag | `createLeaderboardFlow`, `createGameHooks`, `createChallengeFlow`, `createStartup` tests | `f492944`: 5 failed in 4 files | `783784c`: 50 files, 413 tests |
| Rating and browser flag | `app/browserFlag.test.js`, `app/createRatingFlow.test.js` | `23d2f10`: modules missing | `5db8493`; `0b0491d` moves practiceFlag onto it with its tests unchanged |
| Results screen, wiring, docs | DOM, checked in the browser (rule 23) | none | `3068beb`, `d4c8c55` |
| Final-review fixes: keyboard-assisted rounds | `app/createKeyRoundTracker.test.js`, `RushGame.test.js` | `deb0783`: module missing; `g.round` undefined | `c7e13b6` |
| Final-review fixes: reroll link, name label, timeout, name store, rejected hook | `createChallengeFlow`, `createLeaderboardFlow`, `createLeaderboard`, `playerName`, `createGameHooks` tests | `c9fe7c5`, `a0f0045`: `relink is not a function`, `setLink` not called, no `signal`, and more | `2d02dd4` |
| Final-review fixes: per-player board, per-minute cap, `search_path = ''` | the SQL sync test (the SQL itself can't run here) | none | `8021119` |

`npm run check` (tests + build) passes: 53 files, 452 tests. `main.js` is 199 lines and `RushGame.js` 200.

## Browser check (in-app Chromium, keyboard mode, Supabase calls answered by an in-page stub)

- After a keyboard round, the results show the top 10 and "Play with your hands to join the board ✋". No score is
  posted; only `top_scores` is called.
- The challenge link carries `n=<name>`.
- A name that looks like HTML renders as text.
- The card fits a 1440×900 screen. At 1024×768 it scrolls.
- A rating tap sends `rating_given {value: 'good'}` once and shows "Thanks! 💚". A second tap does nothing, and
  `magicHands.rated` is saved.
- 🎲 shows and saves a new name.

After the final-review fixes, a second keyboard round showed:

- Again no score posted. `top_scores` was sent with an abort `signal` (the 8 s timeout).
- 🎲 changed the label and the saved name, and rebuilt the challenge link from `n=Cosy+Snowman+59` to
  `n=Fuzzy+Pinecone+19`. The label stayed on the new name.
- No console errors, apart from the stubbed backend's 404s for events sent before the stub was installed.

Not checked: a camera round posting a score with the rank line, a real Supabase project, and any browser other
than Chromium.
