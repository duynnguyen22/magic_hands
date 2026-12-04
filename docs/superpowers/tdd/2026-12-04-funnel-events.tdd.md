# TDD evidence: funnel event log

**Source plan:** [2026-12-03-product-test-launch.md](../plans/2026-12-03-product-test-launch.md), Week 1
(the `track()` adapter and the funnel events left open by the challenge-link run).
**Branch:** `feature/funnel-events` (from `main` at `d038f77`). **Runner:** Vitest via `npm test`.

## Scope of this run

Done:

- `net/createEventLog.js`: `track(name, props)` posts one row to the Supabase `events` table (insert-only for
  `anon`); `once(name)` sends a name only the first time per page. No url or key → sends nothing. A failed send is
  dropped and never reaches the player.
- The funnel events (names in `config.EVENTS`): `page_opened`, `camera_started`, `camera_failed {reason}`,
  `keyboard_only` (startup); `challenge_opened {score}`, `phone_gated {challenged}`, `challenge_sent {copied}`,
  `gate_link_sent {method}` (challenge flow); `rush_finished {score, hits}` (game hooks); `first_gesture`
  (hand input).
- `app/createHandInput.js`: the per-frame hand code moved out of `main.js` so it can be tested and count
  `first_gesture`.

Not done:

- The 2-tap rating and its event.
- Env vars for the Vercel Preview and Development targets (only Production has them today).

## User journeys

1. As the director, I want to see how many visitors get from opening the page to finishing a Rush round, so
   that I know where players drop off.
2. As the director, I want to see whether challenge links are sent and opened, so that I know if the game spreads.
3. As a player, I want the game to work the same when tracking is blocked or offline, so that analytics never
   gets in my way.

## Task report

| Plan task | Test target | RED evidence (`360833d`) | GREEN evidence |
|---|---|---|---|
| Event log: endpoint, headers, body, `once`, no-op, dropped failures, bad name throws | `net/createEventLog.test.js` | `Cannot find module './createEventLog.js'` | `094a424` |
| Startup events | `app/createStartup.test.js` | 4 failed: `track` not called with `page_opened` / `camera_started` / `camera_failed {reason:'NotAllowedError'}` / `keyboard_only` | `094a424` |
| Challenge events | `app/createChallengeFlow.test.js` | 4 failed: `challenge_opened {score:840}`, `phone_gated {challenged:true}`, `challenge_sent {copied:true}` not sent; `handlers.gateEmail is not a function` | `094a424` |
| Rush finished | `app/createGameHooks.test.js` | 1 failed: `rush_finished` not sent | `094a424` |
| First gesture, hand loop extracted | `app/createHandInput.test.js` | `Cannot find module './createHandInput.js'` | `094a424` |

RED totals: 5 files failed, 9 tests failed, 286 passed (295). GREEN: 36 files, 306 tests passed.
`5b1cf0e` wires `main.js` and updates AGENTS.md; `npm run check` (tests + build) passes.

## Browser check

- Dev server without the Supabase env vars, keyboard mode, item spawned: no request to `/rest/v1`, no console
  errors.
- In the same page, `createEventLog` with the project url and publishable key: Supabase answered `201`, and the
  row `{name: 'page_opened', props: {env: 'verify', check: true, session: 'verify-…'}}` is in `public.events`.

Not checked: a real camera (`camera_started`, `first_gesture`) and a deployed Production build.
