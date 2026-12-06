# Phase 4: Harden and Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Magic Hands ready for its Dec 20 launch. That means:
- error events from players' browsers;
- a privacy note;
- chat link previews that show the challenger's score, from the Phase 1 "Must" that was never built;
- the launch kit: an English invite, a seed-list template and a laptop test checklist.

**Architecture:**
- Error events reuse the funnel event log through a pure reporter, `app/createErrorReport`, bound to `window` in the same way as `bindKeyboard`.
- The privacy note is a `<details>` block on the start screen, so it needs no JavaScript.
- Link previews:
  - Challenge links move from `/?c=…` to `/c?c=…`. On Vercel, `/c` is rewritten to a function, `api/c.js`. It serves HTML with `og:` tags built by a pure `game/challengePreview.js`, then sends the person on to `/?c=…`.
  - `api/og.js` draws the 1200×630 PNG with `@vercel/og`.
  - In dev, Vite's SPA fallback serves `index.html` for `/c`, so links still open the game.

**Tech Stack:** Plain JS (ES modules), Vite, Vitest, Vercel Node.js functions (Web `Request`/`Response` handlers), `@vercel/og`.

**Spec:**
- [2026-12-03-product-test-launch.md](2026-12-03-product-test-launch.md): Phase 4 "Harden and launch", plus the "Link preview" decision and the Week 1 `api/c` / `api/og` tasks.
- The director's answers on Dec 5: include the full score preview in Phase 4; the invite message is in English only.

## Global Constraints

- Phase 4 is done when `npm run check` is green, there are no console errors on macOS or Windows, and the invite message is drafted.
- Link preview: `api/c` serves HTML with `og:` tags, then redirects to `/?c=…`; `api/og` draws the image. Chat apps don't run JS, so tags set in the page don't show.
- AGENTS.md rules apply:
  - files ≤ 200 lines, functions ≤ 40;
  - layers import one way; pure modules have tests next to them;
  - JSDoc every export; user-facing text in `app/messages.js`;
  - no magic numbers in logic; `Object.freeze` shared tables;
  - only `main.js` touches DOM ids.
- `main.js` must stay ≤ 200 lines (it is 199 now).
- Rule 17: pin runtime dependencies exactly. Rule 18: a new dependency needs a written reason. `@vercel/og` is the only new one. The reason: it renders text to PNG on the server, which a 20-line helper can't do, and SVG previews don't show in Zalo or Facebook.
- Never send a player's free-text data in events. Error messages are cut and stripped of URL queries.
- Names from a challenge link are anyone's input. Every name that reaches HTML is escaped, and every name that reaches the image is plain text.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A crafted challenge link** (`n=<script>…`, `n="><meta…`, a huge `c=`, or no params at all). Expected: `/c` still serves a safe page with the default title, and `/api/og` still draws a generic card. Pinned in Task 3 (escaping and default tests) and Task 4 (handler tests).
2. **A page that throws in a loop**, for example inside a rAF callback. Expected: at most `ERRORS.MAX_PER_PAGE` `js_error` events per page, the same message sent once, and the game unaffected. Pinned in Task 1.
3. **An error message carrying a URL with `?c=…&n=Name`**. Expected: the event carries no query string, so no name leaves the page. Pinned in Task 1.
4. **A link copied in dev or on a preview deploy.** Expected: `/c?…` opens the game there too (Vite SPA fallback locally; the Vercel rewrite on deploys). Pinned in Task 3's `challengeUrl` tests; the controller checks it on the preview deploy.
5. **Crawlers following `og:url`.** Expected: `og:url` is the `/c?…` link itself, not `/?c=…`, so Facebook doesn't swap in the static page's tags. Pinned in Task 3.

---

## File structure

| File | Responsibility |
|---|---|
| `src/app/createErrorReport.js` (+ test) | Pure: turns an error, a rejection or a lost WebGL context into at most N `js_error` events with scrubbed props |
| `src/app/bindErrorReport.js` | Adds the `error`, `unhandledrejection` and `webglcontextlost` listeners. Gets `window` and `canvas` injected, like `bindKeyboard` |
| `src/game/challengePreview.js` (+ test) | Pure: the preview's title, description and image URL for a challenge, the escaped HTML page, and the OG card's element tree |
| `api/c.js`, `api/og.js` (+ `api/c.test.js`, `api/og.test.js`) | Thin Vercel functions over `readChallenge` and `challengePreview` |
| `vercel.json` | The `/c` → `/api/c` rewrite |
| `index.html`, `src/privacy.css` (imported from `src/style.css`) | The privacy `<details>` and default `og:` / description meta tags |
| `docs/launch/invite.md`, `docs/launch/seed-list.md`, `docs/launch/laptop-test.md` | The launch kit |

---

### Task 1: Error events

**Files:**
- Create: `src/app/createErrorReport.js`, `src/app/createErrorReport.test.js`, `src/app/bindErrorReport.js`
- Modify: `src/config.js` (`EVENTS.JS_ERROR`, a new `ERRORS` table), `src/main.js` (wire it right after `events` is created), `AGENTS.md`

**Interfaces:**
- Consumes: `events.track(name, props)` from `net/createEventLog` (never rejects).
- Produces:
  - `createErrorReport({ track, rules = ERRORS })` → `{ onError(event), onRejection(event), onContextLost() }`;
  - `bindErrorReport(target, canvas, report)`, which adds the three listeners;
  - `EVENTS.JS_ERROR = 'js_error'  // { kind: 'error' | 'rejection' | 'webglLost', message, source, line }`;
  - `ERRORS = { MAX_PER_PAGE: 5, MESSAGE_MAX_CHARS: 160 }`.

- [ ] **Step 1: Write the failing tests** in `src/app/createErrorReport.test.js`. Use a `track` spy and plain objects shaped like `ErrorEvent` (`{ message, filename, lineno, error }`) and `PromiseRejectionEvent` (`{ reason }`):
  - `'sends js_error with kind, message, source file name and line'`: `onError({ message: 'Uncaught TypeError: x is undefined', filename: 'https://site.app/assets/main-abc.js?v=1', lineno: 12, error: new TypeError('x is undefined') })` → `track('js_error', { kind: 'error', message: 'TypeError: x is undefined', source: 'main-abc.js', line: 12 })`. The message comes from `error.name + ': ' + error.message` when `error` is an Error, else from `event.message`.
  - `'reports a rejection with an Error or a plain value'`: `onRejection({ reason: new Error('boom') })` → `{ kind: 'rejection', message: 'Error: boom', source: '', line: 0 }`. `onRejection({ reason: 'nope' })` → message `'nope'`. `onRejection({ reason: undefined })` → message `'undefined'`.
  - `'strips query strings and hashes from URLs in the message'`: a message containing `https://site.app/?c=840-abc&n=Jolly+Elf+42#x` → the sent message contains `https://site.app/` and not `n=` or `Jolly`.
  - `'cuts long messages to MESSAGE_MAX_CHARS'`: a 1000-character message → `message.length === ERRORS.MESSAGE_MAX_CHARS`.
  - `'sends the same kind and message only once'`: two identical errors → one `track` call.
  - `'sends at most MAX_PER_PAGE events'`: 10 different errors → `track` called 5 times.
  - `'reports a lost WebGL context once'`: `onContextLost()` twice → one `track('js_error', { kind: 'webglLost', message: 'WebGL context lost', source: '', line: 0 })`.
  - `'never throws, even on odd events'`: `onError({})`, `onError(null)`, `onRejection(null)` don't throw. Use `message: ''` and `source: ''` where missing.

- [ ] **Step 2: Run** `npx vitest run src/app/createErrorReport.test.js`. Expected: FAIL, because `./createErrorReport.js` can't be found.

- [ ] **Step 3: Implement**
  - `createErrorReport` in `src/app/createErrorReport.js`. Keep the dedupe set and the counter inside the closure (no module state). URLs are scrubbed with a regex that drops everything from `?` or `#` up to the next whitespace. `source` is the last path segment of `filename` without its query.
  - `bindErrorReport(target, canvas, report)` in `src/app/bindErrorReport.js`: `target.addEventListener('error', report.onError)`, `'unhandledrejection'` → `onRejection`, and `canvas.addEventListener('webglcontextlost', report.onContextLost)`. It has no logic, so no test (rule 23).
  - Config entries go in `src/config.js` as listed under Interfaces.

- [ ] **Step 4: Wire in `main.js`** right after `const events = createEventLog(…)`: `bindErrorReport(window, dom.canvas, createErrorReport({ track: events.track }));`. Keep `main.js` ≤ 200 lines. If needed, make room by grouping imports, for example one import statement per module that exports two names. Don't move logic.

- [ ] **Step 5: Run** `npm run check`. Expected: all tests pass and the build succeeds.

- [ ] **Step 6: AGENTS.md**
  - Add both files to the Architecture tree.
  - Add `js_error` to the funnel-events paragraph, saying it's capped and scrubbed.
  - Add `createErrorReport` to rule 20.

- [ ] **Step 7: Commit** RED (`test: add failing tests for error events`) after Step 2. Commit GREEN (`feat: error events from the page (js_error)`) after Step 6.

### Task 2: Privacy note and default page meta

**Files:**
- Create: `src/privacy.css`, imported from `src/style.css`. `style.css` is 197 lines and stays ≤ 200.
- Modify: `index.html` (the start card and `<head>`), `src/style.css` (one `@import`), and `AGENTS.md` (the `style.css` line in the Architecture tree)

**Interfaces:** None. This task is static markup and CSS.

- [ ] **Step 1: Add to `<head>`**
  - `<meta name="description" content="A Christmas game you play with your hands, through your webcam. Open it on a laptop or desktop.">`
  - `<meta property="og:title" content="Magic Hands 🎄">`
  - `og:description` with the same text as the description
  - `<meta property="og:type" content="website">`
  - `<meta name="twitter:card" content="summary_large_image">`
  - No `og:image` here: it must be an absolute URL, and only `api/c` knows the host.

- [ ] **Step 2: Add a `<details class="privacy">`** at the end of the start card, after `#status`.
  - Summary: `🔒 Privacy`.
  - Body, exactly these paragraphs:
    - `Your camera stays on your device. Hand tracking runs in this browser; no video or photos leave it, and cards are saved only where you choose.`
    - `To learn how the game is played, we count anonymous events: the page opening, the camera starting, gestures, scores, challenge links, errors and your rating, tied to a random id for this visit. No cookies.`
    - `If you play Gesture Rush with your camera, your score goes on the public leaderboard under a made-up name like Jolly Elf 42. Your best score, that name and a few settings are kept in this browser.`
    - `Events and scores are stored with Supabase; page visits and speed are measured by Vercel Web Analytics, which also uses no cookies.`
  - This is the one exception to "user text in messages.js". The note is static markup with no logic, like the rest of `index.html`'s copy, so say so in an HTML comment.

- [ ] **Step 3: Style it** small and quiet: the summary at the size of `.ghost` text, a muted colour, and the body text compact. The start card must still fit a 13" laptop (900 px tall) with the note open; give the card `max-height: 92vh; overflow: auto` if it doesn't already have it.

- [ ] **Step 4: Run** `npm run check`. Expected: it passes.

- [ ] **Step 5: Commit** `feat: privacy note on the start screen and default page meta`.

### Task 3: Challenge preview logic and `/c` links

**Files:**
- Create: `src/game/challengePreview.js`, `src/game/challengePreview.test.js`
- Modify:
  - `src/config.js`: `CHALLENGE.LINK_PATH: '/c'` and a new `PREVIEW` table;
  - `src/game/challenge.js`: `challengeUrl`;
  - `src/game/challenge.test.js`, `src/app/createChallengeFlow.test.js`, and any other test that expects `/?c=`;
  - `src/app/messages.js`.

**Interfaces:**
- Consumes: `readChallenge(search)` → `{ score, seed, name } | null` and `challengeQuery(challenge)` from `game/challenge.js`.
- Produces:
  - `challengeUrl(pageUrl, challenge)` now returns `<origin>/c?<query>`. The origin comes from `new URL(pageUrl).origin`, and `LINK_PATH` comes from config.
  - `previewMeta(challenge, origin, copy)` → `{ title, description, imageUrl, url, gameUrl }`:
    - `url` is the `/c?…` link (used for `og:url`);
    - `gameUrl` is `/?<query>` relative (the redirect target);
    - `imageUrl` is `<origin>/api/og?<query>`;
    - with `challenge` null: `title = PREVIEW.DEFAULT_TITLE`, `url = origin + '/'`, `gameUrl = '/'`, `imageUrl = origin + '/api/og'`.
  - `previewPage(meta)` → a complete HTML string.
  - `ogCard(challenge, copy)` → a Satori element tree (plain `{ type, props: { style, children } }` objects, no JSX).
  - `PREVIEW = { IMAGE_WIDTH: 1200, IMAGE_HEIGHT: 630, DEFAULT_TITLE: 'Magic Hands 🎄' }`.
  - `MESSAGES.previewTitle(name, score)` → `` `${name ?? 'A friend'} scored ${score} in Gesture Rush. Beat it!` ``
  - `MESSAGES.previewDescription` → `'A Christmas game you play with your hands, through your webcam. Open it on a laptop or desktop.'`
  - `MESSAGES.previewCard` → `{ beat: 'Beat my score in Gesture Rush', footer: 'Magic Hands · play with your hands on a laptop', generic: 'Play Gesture Rush with your hands' }`.

  `game/` may not import `app/messages.js`, so the texts come in as `copy`. The functions in Task 4 pass `MESSAGES`.

- [ ] **Step 1: Write the failing tests** in `src/game/challengePreview.test.js`, with `copy` taken from `MESSAGES`:
  - `'previewMeta: title, links and image for a challenge'`: `{ score: 840, seed: 123, name: 'Jolly Elf 42' }` with `'https://magic.example'` →
    - `title === 'Jolly Elf 42 scored 840 in Gesture Rush. Beat it!'`;
    - `url === 'https://magic.example/c?c=840-3f&n=Jolly+Elf+42'`;
    - `gameUrl === '/?c=840-3f&n=Jolly+Elf+42'`;
    - `imageUrl === 'https://magic.example/api/og?c=840-3f&n=Jolly+Elf+42'`.
  - `'previewMeta: no challenge gives the default page'`: `null` → `title === 'Magic Hands 🎄'`, `gameUrl === '/'`, `imageUrl === 'https://magic.example/api/og'`.
  - `'previewPage escapes every value'`: a meta whose title is `'"><script>alert(1)</script>'` → the output contains `&quot;&gt;&lt;script&gt;` and no `<script>alert`.
  - `'previewPage carries og and twitter tags'`:
    - the output contains `property="og:title"`, `og:description`, `og:image`, `og:image:width" content="1200"`, `og:image:height" content="630"`, `og:url` (equal to `meta.url`), `name="twitter:card" content="summary_large_image"`;
    - a `<meta http-equiv="refresh" content="0; url=…">` to `gameUrl`;
    - a visible `<a href>` to `gameUrl`.
  - `'ogCard shows the name and score as text, and a generic card without a challenge'`: collect every string child in the tree recursively → for the challenge, the strings include `'Jolly Elf 42'`, `'840'` and `copy.previewCard.beat`; for `null`, they include `copy.previewCard.generic` and no digits-only string.
- Update `challenge.test.js`:
  - `challengeUrl('https://magic.example/?c=1-1#x', …)` → starts with `'https://magic.example/c?'`;
  - `challengeUrl('http://localhost:5173/c?c=5-a', …)` → `'http://localhost:5173/c?…'`.
- Update every test that expected `/?c=` in a link.

- [ ] **Step 2: Run** `npx vitest run src/game`. Expected: FAIL, because the module is missing and `challengeUrl` still gives `/?c=`.

- [ ] **Step 3: Implement**
  - `src/game/challengePreview.js`:
    - an `escapeHtml(text)` helper (`& < > " '`), applied to every interpolated value;
    - the page is `<!doctype html>`, `lang="en"`, `<meta charset="utf-8">`, the tags above and a one-line body;
    - the card is 1200×630, with a dark night background matching the game (`#0b1530` to `#1b2a5c`, top to bottom) and white and gold text;
    - the card has no emoji, because rendering them would fetch images from a CDN at request time.
  - `challengeUrl` in `game/challenge.js` builds its link from the URL origin, `CHALLENGE.LINK_PATH` and `challengeQuery`.
  - Messages go in `app/messages.js`.

- [ ] **Step 4: Run** `npm run check`. Expected: it passes.

- [ ] **Step 5: Commit** RED (`test: add failing tests for the challenge link preview`) after Step 2, and GREEN (`feat: challenge preview page, card and /c links`) after Step 4.

### Task 4: Vercel functions and the `/c` rewrite

**Files:**
- Create: `api/c.js`, `api/og.js`, `api/c.test.js`, `api/og.test.js`, `vercel.json`
- Modify: `package.json` (add `"@vercel/og"` pinned exactly at the latest stable version: run `npm view @vercel/og version`, then `npm install --save-exact`), `AGENTS.md`

**Interfaces:**
- Consumes: `readChallenge`, `previewMeta`, `previewPage`, `ogCard`, `PREVIEW` and `MESSAGES` from Task 3.
- Produces:
  - `api/c.js` exports `GET(request: Request): Response`;
  - `api/og.js` exports `GET(request: Request): Promise<Response>`;
  - `vercel.json` is `{ "rewrites": [{ "source": "/c", "destination": "/api/c" }] }`.

- [ ] **Step 1: Write the failing tests**
  - `api/c.test.js`:
    - `'serves the preview page for a challenge'`: `GET(new Request('https://magic.example/c?c=840-3f&n=Jolly+Elf+42'))` → `status 200`, `content-type` starts with `text/html`, and the body contains `Jolly Elf 42 scored 840` and `https://magic.example/api/og?c=840-3f`.
    - `'serves the default page for a broken link'`: `?c=abc&n=<x>` → `200`, the body contains `Magic Hands`, and no `<x>` appears.
    - `'caches for an hour'`: `cache-control` contains `max-age=3600`.
  - `api/og.test.js`:
    - `'draws a PNG for a challenge and for no challenge'`: `GET(new Request('https://magic.example/api/og?c=840-3f&n=Jolly+Elf+42'))` → `status 200` and `content-type: image/png`. Assert that the first 4 bytes of `await res.arrayBuffer()` are the PNG signature `89 50 4E 47`. Do the same for `/api/og`.
    - If `@vercel/og` can't render under Vitest's Node environment, stop and report NEEDS_CONTEXT with the error. Don't mock it away.

- [ ] **Step 2: Run** `npx vitest run api`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement**
  - `api/c.js`: read the challenge from `new URL(request.url).search` with `readChallenge`, build `previewMeta(…, url.origin, MESSAGES)`, and return `new Response(previewPage(meta), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } })`.
  - `api/og.js`: `new ImageResponse(ogCard(challenge, MESSAGES), { width: PREVIEW.IMAGE_WIDTH, height: PREVIEW.IMAGE_HEIGHT, headers: { 'cache-control': 'public, max-age=31536000, immutable' } })`. The image depends only on the URL, so long caching is safe.
  - `vercel.json` as in Interfaces.
  - The functions are entry points like `main.js`. They may import `src/game`, `src/config` and `src/app/messages.js`, and nothing that touches the DOM.

- [ ] **Step 4: Run** `npm run check`. Expected: it passes. The Vite build ignores `api/`; check that `dist/` has no `api` folder.

- [ ] **Step 5: AGENTS.md**
  - Add `api/` and `vercel.json` to the Architecture tree, with what each serves.
  - Add a "Link previews" paragraph in Data flow: chat apps fetch `/c?…`; `api/c` serves `og:` tags and sends people on to `/?c=…`; `api/og` draws the card.
  - Under Layering, note that `api/` is a server entry: it may import `game/`, `config` and `app/messages.js` only.
  - Add the new tests to rule 20.
  - Add the dependency reason for `@vercel/og` under Dependencies.

- [ ] **Step 6: Commit** RED (`test: add failing tests for the link preview functions`) after Step 2, and GREEN (`feat: api/c and api/og link previews on Vercel`) after Step 5. The GREEN commit includes `package.json` and `package-lock.json`.

### Task 5: Launch kit

**Files:**
- Create: `docs/launch/invite.md`, `docs/launch/seed-list.md`, `docs/launch/laptop-test.md`

**Interfaces:** none.

- [ ] **Step 1: `invite.md`**, English only, with two versions:
  - a group-chat post of 3–5 short lines: what it is (a Christmas game you play with your hands through a laptop webcam), the ask (play one Gesture Rush round, then challenge 2 friends with the link), "laptop or desktop, Chrome/Edge/Safari/Firefox", and `<LINK>`;
  - a 1:1 message of 2–3 lines.

  Plain, friendly and with no hype words. Add a line on when to send: Dec 20, morning.

- [ ] **Step 2: `seed-list.md`**: a table template for 30 people, with the columns `#`, `Name`, `Where they'll see it (Zalo/Slack/…)`, `Laptop?`, `Sent`, `Played`, `Challenged someone`. Add a note: pick people who sit at computers (office and class groups), per the plan's risk table.

- [ ] **Step 3: `laptop-test.md`**, the Phase 4 test pass checklist:
  - Machines: your Mac and the borrowed Windows laptop. Browsers: Chrome, Edge, Safari (Mac) and Firefox.
  - For each one:
    - start, camera, the first gesture under 30 s;
    - a Gesture Rush round, and the results with the board and rating;
    - copy the challenge link, paste it into Zalo, Messenger and Slack, and check the preview image;
    - open the link on a second laptop and on a phone (the gate);
    - DevTools console: no errors.
  - A results table to fill in.
  - Where to look afterwards: the `events` table for `js_error` rows, and the `scores` table.

- [ ] **Step 4: Commit** `docs: launch kit (invite, seed list, laptop test)`.

---

## After the tasks (controller)

- Push the branch. Vercel builds a preview deploy. Then on the preview URL:
  - `curl` `/c?c=840-3f&n=Jolly+Elf+42` and check the `og:` tags;
  - open `/api/og?…` and look at the image;
  - open `/c?…` in the browser and check that it lands on the game with the challenge banner.
- The director pastes a preview link into the real chat apps; that check is theirs.
