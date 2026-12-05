# TDD evidence: Phase 4, harden and launch

**Source plan:** [2026-12-05-phase4-harden-launch.md](../plans/2026-12-05-phase4-harden-launch.md), from the launch
plan's Week 4 tasks.
**Branch:** `feature/harden-launch` (stacked on `feature/leaderboard-rating` at `265d0c8`). **Runner:** Vitest via `npm test`.

## Scope of this run

Done:

- `js_error` events for page errors, rejected promises and a lost WebGL context.
  - At most 5 per page, deduped by kind and message.
  - URL queries are scrubbed, and the report never throws.
- A privacy note on the start screen, plus default page meta.
- Challenge links now go out as `/c?c=…&n=…`. On Vercel:
  - `api/c` serves the link-preview page. It has escaped `og:` tags, sends no referrer, and a script moves people
    on to `/?c=…`.
  - `api/og` draws the 1200×630 score card with satori + resvg.
- The phone gate shares the same `/c` link.
- The launch kit: the English invite, a 30-row seed list and the laptop test checklist.

Not done:

- A real chat-app check (Zalo, Messenger, Slack, Facebook's Sharing Debugger). This needs a deploy.
- A check on the Vercel preview deploy. See "Still to check" below.
- The test pass on Windows, Safari and Firefox.

## User journeys

1. As a player, I want my challenge link to show my name and score in the chat, so that friends tap it.
2. As a friend, I want a challenge link to open the game with the challenge, on a laptop or through the phone gate.
3. As the director, I want to see errors from players' browsers, so that I know when the game breaks for them.
4. As a player, I want to know what the game keeps and sends before I turn on my camera.

## Task report

| Plan task | Test target | RED evidence | GREEN evidence |
|---|---|---|---|
| Error events | `app/createErrorReport.test.js` | `f61e9d6`: module missing | `04db1c8`; `137755f` makes odd values safe (its RED: "Cannot convert object to primitive value") |
| Privacy note, page meta | DOM, checked in the browser (rule 23) | none | `f7b81ea` |
| Preview logic, `/c` links | `game/challengePreview.test.js`, `game/challenge.test.js` | `0e6252d`: module missing; `challengeUrl` gave `/?c=` | `58b4d3c` |
| Vercel functions | `api/c.test.js`, `api/og.test.js` | `a44d669`: modules missing; the plain-Node import failed on `import.meta.env.BASE_URL` | `1048b70`; `462b86b` (satori + resvg, `.vercelignore`, 500 + no-store on failure); `ad9ab41` (`GET` ignores extra arguments) |
| Launch kit | docs | none | `3742d50` |
| Final-review fixes: JS redirect, no referrer, generic `og:url` is `/c`, gate shares `/c` | `challengePreview`, `api/c` and `createChallengeFlow` tests | `8147105`: 11 tests failed | `fa71dfd`, `e95393f`; docs in `4551bf5` |

`npm run check` (tests + build) passes: 57 files, 485 tests. `npm audit --omit=dev` finds 0 vulnerabilities.

## Browser check (in-app Chromium, dev server, Supabase calls answered by a stub)

- `/c?c=840-3f&n=Jolly+Elf+42` opens the game with "🎯 Jolly Elf 42 scored 840 in Gesture Rush. Beat it!". In dev,
  Vite serves `index.html` for `/c`.
- With the privacy note open, the start card fits 1440×900 without scrolling. At 1280×720 it scrolls inside the card.
- Nine thrown errors sent exactly five `js_error` events. Each message read `…at https://x.app/`, with no query
  and no name.
- No console errors other than the stubbed backend's 404s.
- In plain Node:
  - `api/c` returns the preview page, with `og:url` on the `/c?…` link and `no-referrer` in `<head>`.
  - `api/og` returns a PNG both with and without a challenge.

## Still to check

- **The generic preview card is drawn wrong.** I found this by rendering the PNGs after the final review:
  - the "Magic Hands" footer falls below the image;
  - "Play Gesture Rush with your hands" runs off the right edge.

  The root `div` is 1200×630 and its padding is added outside that size. This card is what the launch invite link
  (`/c`) shows.
- **On the Vercel preview deploy:**
  - The Functions list shows only `api/c` and `api/og`.
  - `curl /c?…` shows the `og:` tags.
  - `/api/og?…` returns `image/png`.
  - `HEAD` requests answer 200.
  - Facebook's Sharing Debugger keeps the `/c?…` URL.
  - The Analytics referrer carries no `n=`.
