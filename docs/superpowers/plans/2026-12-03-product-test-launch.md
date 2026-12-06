# Magic Hands: product-test execution plan

**Goal:** put a public Magic Hands online by **Sun Dec 20**, made for **laptops and desktops**. Players who
finish Gesture Rush can send a "Beat my 840" challenge link. By **Dec 31**, learn from about 100 players
whether gesture games could be a product.

**Time:** Dec 3–19 has 17 days. Minus two Sundays off (Dec 6, 13), that's 15 days × 6 h = **90 h**.
**80 h** are planned and **10 h** are buffer.

## Brief

- **Goal:** put Magic Hands in front of real players as a product test: a public site where Gesture Rush
  scores turn into "Beat my score" challenge links.
- **Why:** find out whether gesture-driven web games could become a product, for example brand campaigns.
- **Platform:** laptop or desktop with a webcam, in Chrome, Edge, Safari or Firefox. Phones and tablets get
  a "Play this on your laptop" screen that keeps the challenge and helps send the link to a computer.
- **Done by Dec 20:** a public URL that works on macOS and Windows laptops, with challenge links, a funnel
  of analytics events and a 2-tap rating. By Dec 31, about 100 players have played it.
- **Scope:**
  - **Must:** challenge link, with copy-link (plus the share sheet where the desktop browser has one) and a
    link preview image.
  - **Next:** a foolproof first 30 seconds on any laptop webcam, then a global leaderboard that uses preset
    names.
  - **Later:** new items, multiplayer, card sharing.
  - **Out:** video clips, other languages, playing on phones and tablets.
- **Starting point:** the game was built in about 3 days. It has three modes, CI and strict architecture
  rules. It isn't deployed anywhere. Card sharing was removed because Web Share was flaky.
- **Resources:** full-time for 17 days, about 100 h. Your own laptop, plus a borrowed Windows laptop with a
  built-in webcam. Free tiers only.

## Key decisions

| Decision | Choice | Why | Alternative rejected |
|---|---|---|---|
| Platform | Laptop and desktop only | Hand tracking and 3D need a stable webcam, a big screen and a GPU; one target halves the testing | Phones as first-class players: much more performance and layout work |
| Phones and tablets | A gate screen: the challenge ("Jolly Elf 42 scored 840"), "Play this on your laptop", copy-link and email-it-to-myself buttons | Most chat links are opened on a phone; the gate keeps the challenge instead of losing it | A bare "not supported" message |
| Phone detection | `pointer: coarse` together with a narrow screen, in a pure `deviceGate.js` with tests | A touch laptop must still count as a laptop | User-agent sniffing |
| Hosting | Vercel (static Vite build + 2 small functions) | Free; functions give link previews | GitHub Pages: no server, so no score in the preview |
| Analytics | **An events table in Supabase**, written by a `track()` adapter | Vercel's custom events are only on Pro/Enterprise; Supabase is needed anyway | Vercel Analytics: page views only on the free plan |
| Supabase client | Plain `fetch` to its REST API (about 20 lines) | AGENTS.md rule 18 prefers a small helper over a package | `@supabase/supabase-js` |
| Fair challenges | A seeded rng passed to `rushTargets` | Both players get the same target sequence | Random targets, which make score comparisons unfair |
| Sharing on desktop | Copy-link first, with a toast; `navigator.share` only where the browser has it | Desktop share sheets are patchy; pasting a link into chat always works | Web Share alone |
| Link preview | `api/c` serves HTML with `og:` tags, then redirects to `/?c=…`; `api/og` draws the image | Chat apps don't run JS, so tags set in the page don't show | A static image without the score |
| Names | Preset names like "Jolly Elf 42" | No moderation, no personal data | Free text plus a word filter |

## Phases and milestones

| Phase | Dates | Hours | Deliverable | Done when… |
|---|---|---|---|---|
| 0. Ship it | Dec 3–4 | 10 | Public URL, events flowing | The live site loads and the hand model works in Chrome and Safari on your laptop; `camera_started` rows show in Supabase |
| 1. Challenge link | Dec 5–9 | 24 | Seeded Rush, copy-link, preview image, phone gate | **Milestone Dec 9:** you send a link from your laptop; a friend sees the score preview in chat, opens it on their laptop and plays the same targets; opened on a phone, it shows the gate with the challenge |
| 2. Any laptop, first 30 s | Dec 10–12 | 18 | Load progress, "show me your hand" coaching, a low-light hint, gesture tutorial before Rush, quality settings for integrated GPUs, browser test pass | A first-time person on an unfamiliar laptop gets a gesture to work in under 30 s, 3 times out of 3, in Chrome, Edge, Safari and Firefox |
| 3. Leaderboard and rating | Dec 14–16 | 18 | Top 10 plus your rank on the results screen, preset names, 2-tap 😀😐🙁 | A score saves through a function that checks it against the maximum possible score; a rating lands in the events table |
| 4. Harden and launch | Dec 17–18 (+ Dec 19 buffer) | 10 | Laptop test pass, error events, privacy note, list of 30 people to seed | `npm run check` is green, no console errors on macOS or Windows, and the invite message is drafted |
| Learn | Dec 20–31 | ~1 h/day | Launch, then a daily funnel check and watching 5 people play | A one-page decision memo on **Dec 31** |

The funnel to watch:
`page_opened → (phone_gated | camera_started) → first_gesture → rush_finished → challenge_sent → challenge_opened`.

`phone_gated` is a product answer on its own: if most challenge links die on phones, the memo has to say
whether desktop-only is a dealbreaker.

## Week 1 tasks (Dec 3–9)

- [ ] Run `npm run build && npx vite preview` and check that the MediaPipe WASM and model load from `dist/`.
      The WASM is served by a plugin in `vite.config.js`, so it may work only in dev.
- [ ] Create the Vercel project from `main` and switch on preview deploys for each branch.
- [ ] Supabase: create an `events` table (`name`, `props jsonb`, `created_at`). The access rules allow
      anonymous inserts only, with no reads.
- [ ] Add `track(name, props)` in a new `net/` layer, wired in `main.js`, and add the layer to AGENTS.md's
      import rules.
- [ ] Do a first live test on your laptop in Chrome, Safari and Firefox, and write down every problem.
- [ ] Add a pure `utils/seededRng.js` with tests, and inject it into `rushTargets`.
- [ ] Add a pure `game/challenge.js`: encode and decode `{score, seed, name}` in a URL, reject bad input,
      with tests.
- [ ] Start screen: when the URL has `?c=`, show "Jolly Elf 42 scored 840. Beat it!" and start Rush with
      that seed.
- [ ] Results screen: a "Challenge a friend" button that copies the link and shows a toast; use
      `navigator.share` only where it exists. The text goes in `messages.js`.
- [ ] Add a pure `deviceGate.js` with tests, and a phone gate screen that keeps the challenge and offers
      copy-link and email-to-myself (sends `phone_gated`).
- [ ] Add the `api/c` (meta tags and redirect) and `api/og` (score image) Vercel functions, then test the
      previews in Zalo, Messenger, Slack and iMessage.
- [ ] Dec 9: the milestone demo on two laptops plus one phone, then merge.

## Week 2 tasks (Phase 2: any laptop, first 30 s)

Goal: a first-time player on an unfamiliar laptop gets a gesture to work in under 30 s.

- [ ] **Load progress.** Fetch the hand model ourselves, alongside the WASM, and show "Loading hand model… 45%"
  on the start screen. Pure `net/readWithProgress.js` with tests.
- [ ] **"Show me your hand" coaching.** A pure `gestures/HandCoach.js` state machine with tests.
  - No hand seen for 4 s: "Hold one hand up, palm to the camera, an arm's length away".
  - A hand is seen but no gesture fires for 5 s: "Make a fist ✊ and hold it for a moment".
  - The hint stops for good once the first gesture fires.
  - Event: `coach_shown {hint}`.
- [ ] **Low-light hint.** Sample the camera into a tiny canvas once a second. A pure `input/meanLuma.js` with tests
  measures how bright it is. When the room is too dark and no gesture has fired, the coach says "It's a bit
  dark: turn on a light or face a window".
- [ ] **Practice before the first Rush.** The first round on a browser starts with 3 untimed targets (✋ 🎄, ✊ ⛄,
  👍 🎁), then the 3-2-1 countdown.
  - A Skip button jumps to the countdown; Esc leaves the game as usual.
  - The `practice` phase lives in `RushGame`, with tests.
  - Practice is marked done in localStorage.
  - Event: `practice_done {skipped}`.
- [ ] **Quality for integrated GPUs.** A pure `app/qualityGovernor.js` with tests watches the frame time. If it
  stays under 24 fps for 3 s, it steps down one level, at most 2 times, and never back up:
  - Level 1: pixel ratio 1.25 and 60% of the snow.
  - Level 2: pixel ratio 1, 35% of the snow, and hand detection every other frame.
  - Event: `quality_lowered {level, fps}`.
- [ ] **Browser test pass (you).** On Chrome, Edge, Safari and Firefox, on your laptop and a borrowed Windows laptop,
  time a first-time person from Start to their first gesture, 3 times.

## Week 3 tasks (Phase 3: leaderboard and rating)

Detailed in [2026-12-04-phase3-leaderboard-rating.md](2026-12-04-phase3-leaderboard-rating.md).

## Week 4 tasks (Phase 4: harden and launch)

Detailed in [2026-12-05-phase4-harden-launch.md](2026-12-05-phase4-harden-launch.md).

## Daily rhythm

- **Mon–Sat:**
  - 09–12: build, hardest task first.
  - 13–15: build.
  - 15–16: test in two browsers, run `npm run check`, commit.
- **Saturday's last hour:** weekly review. Check the hours used against the plan, then apply the
  fall-behind rule if needed.
- **Sunday:** off. The buffer is the 6 h on Dec 19 plus about 4 h of slack inside the phases.

## Skill gaps (learn each one in the phase that needs it)

| When | Learn | Check yourself |
|---|---|---|
| Phase 0 | Supabase access rules: anonymous key, insert-only policies | Can you explain why the anonymous key is safe to put in the page? |
| Phase 1 | Vercel functions, Open Graph tags, image generation in a function, Clipboard API and desktop Web Share support | Why does a preview need server-made HTML? |
| Phase 2 | Webcam and WebGL differences across desktop browsers: camera permission flows, Firefox's WebGL and WASM speed, integrated-GPU limits | Which browser asks for camera permission every visit? |

For each topic, write 3 recall questions and review them at +1, +3 and +7 days.

## Risks

| Risk | Early sign | What to do |
|---|---|---|
| Most challenge links are opened on phones and lost | `phone_gated` above 50% of `challenge_opened` | Make the gate's "email it to myself" one tap; suggest sharing in desktop chats (work Slack, Zalo PC, Messenger web) |
| Slow on older laptops with integrated GPUs | Under 20 fps on the borrowed Windows laptop | Cap the pixel ratio, reduce snow, run detection every other frame, auto-lower quality when frame time stays high |
| Firefox or Safari behave differently (camera permission, WASM speed) | Errors or a black video in the browser test pass | Fix Chrome and Edge first; give the others a clear "works best in Chrome" note if needed |
| Dim rooms and weak laptop webcams miss hands | Many `camera_started` without `first_gesture` | A low-light hint, the Phase 2 tutorial, the keyboard fallback |
| Fake leaderboard scores | Impossible scores show up | Server-side check against the maximum score, one save per session; hide rows from the dashboard |
| Fewer than 100 players | Under 20 players by Dec 23 | Seed where people sit at computers: office and class groups; ask each player to challenge 2 friends |
| Link previews break in Zalo, Facebook or Slack | No image when the link is pasted | Check with Facebook's Sharing Debugger; keep a static image as a fallback |

## Fall-behind rule

**Cut in this order:**

1. The leaderboard; challenge links already give the competition.
2. The rating prompt; keep the events.
3. The score in the preview image; use a static image.
4. Firefox polish; say "works best in Chrome, Edge or Safari".
5. The animated tutorial; keep the text coaching.

**These never move:** the live URL on Dec 9, the phone gate that keeps the challenge, launch on Dec 20,
funnel events on from day 1, and the decision memo on Dec 31.

## Resources

- [Vercel Analytics: custom events (Pro/Enterprise only)](https://vercel.com/docs/analytics/custom-events.md)
- [Vercel Web Analytics limits and pricing](https://vercel.com/docs/analytics/limits-and-pricing)
- Supabase docs: "Row Level Security"
- MDN: Clipboard API, `Navigator.share()` and their browser support
- MediaPipe Gesture Recognizer web guide (linked from the README)
