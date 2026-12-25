# AGENTS.md — Magic Hands 🎄

Guide for anyone (human or AI agent) changing this codebase. Read it before
editing. The rules here are requirements, not suggestions.

## What this is

A browser toy: the webcam watches your hands (MediaPipe Gesture Recognizer),
and gestures build a Christmas yard scene in a full-screen three.js scene: each
gesture flies its item to that item's own spot until the yard is complete.
Plain JavaScript (ES modules) + Vite. No framework.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at http://localhost:5173 (camera needs localhost or https) |
| `npm test` | Unit tests (Vitest), run once |
| `npm run test:watch` | Unit tests in watch mode |
| `npm run build` | Production build to `dist/` |
| `npm run check` | Tests + build. **Must pass before any change is done.** |
| `npm run test:e2e` | Browser smoke tests (Playwright, ~2 min). First time: `npx playwright install chromium` |

CI (`.github/workflows/ci.yml`) runs `npm ci && npm run check` on Node 22 (`.nvmrc`; Vitest needs ≥ 22.12)
for every pull request and every push to `main`, and keeps the built `dist/` as a download for 7 days.
A second job runs `npm run test:e2e` beside it and keeps the Playwright report for 7 days when it fails.

No camera? Click "No camera? Use the keyboard" and use keys `1–7`, `0`, `B`, `M`, `C` (card), `H` (hide me), `G` (Gesture Rush), `D` (today's Daily Rush), `V` (Gesture Race; hold `Shift` with a key to play for the right-hand player), `?` (replay the newbie tour), `Esc` (leave the race, game or card). Shift+digit reads the physical digit key (`event.code`), so `Shift+1` spawns in every mode and AZERTY digit keys spawn without Shift.

## Architecture

```
api/                   Vercel functions (server entries; Web handler `GET(request)`): c.js serves `/c?…` as an HTML
                       page with og: tags that sends people on to `/?c=…`; og.js draws the 1200×630 PNG (satori + resvg;
                       500 + no-store if drawing fails). _fonts/ holds Geist Regular (SIL OFL), not a function.
.vercelignore          Keeps api/*.test.js out of the deploy (they would otherwise become functions).
vercel.json            Rewrites `/c` to `/api/c` and includes api/_fonts in the og function. Vite builds only index.html, so dist/ has no api folder.
src/
  main.js              Composition root: creates every module and wires them. Nothing else does, except
                       app/createRaceSetup.js and app/createCardSetup.js (they get their DOM elements from main.js
                       and build the race / card modules).
  insights.js          Second entry (production builds only): Vercel Web Analytics + Speed Insights, URLs
                       scrubbed of query/hash by app/scrubInsightsEvent (a challenge link carries a name).
  config.js            ALL tuning numbers (timing, thresholds, sizes, URLs). Re-exports config/input.js (hands, camera,
                       coach, light) and config/play.js (Rush, Race, leaderboard, challenge, preview): import from
                       config.js only.
  types.js             JSDoc typedefs shared across layers (HandFrame, Action, NormPoint…).
  style.css            Imports tour.css (the newbie tour's driver.js popover), card-mode.css (camera bg, card window, hint, picker, HUD), card-preview.css,
                       game-mode.css (Gesture Rush board, target card, results), challenge.css, leaderboard.css
                       (results: top 10 + rating), race-mode.css (Gesture Race split board, divider, results) and privacy.css
                       (start screen privacy note).
  app/
    createActionHandler.js  Carries out Actions (spawn, melt, hearts, card, game…) + sound/toast/sparkles.
    gameHandlers.js         The Rush Actions for createActionHandler (start, daily, skip practice, exit); kept apart for its
                            200-line limit.
    createDecorHooks.js     DecorScene hooks: items fly to yard spots or tumble off, confetti, sound.
    DecorPlacement.js       Yard spot → world point / CSS px / size; shrinks pieces in narrow windows and keeps
                            a stacked spot on its base's placed size.
    createDecorFlow.js      Free-play wiring on the frame loop: the next-spot hint over the yard.
    createDemoFlow.js       The laptop-only screen's attract loop on the frame loop: AttractDemo's Actions → dispatch;
                            stop melts and resets the yard.
    createErrorReport.js    Pure: page errors → capped, deduped, URL-scrubbed `js_error` events (kind, message, file, line).
    bindErrorReport.js      Adds the window error / unhandledrejection and canvas webglcontextlost listeners.
    createStartup.js        Start screen → camera + hand model (or keyboard only); owns the tracker.
    createHandInput.js      Per frame: camera frame → hand overlay, cursors, gesture label, Actions; counts first_gesture.
    createFrameLoop.js      The main loop: calls every per-frame module in the documented order.
    createCoachFlow.js      Coaching on the frame loop: hand count + room light → HandCoach → CoachHint; coach_shown.
    createTourFlow.js       The newbie screen tour: once per browser when free play begins (createStartup's onFreePlay),
                            replayed by the ❓ button / `?` (a `tourStart` Action, free play only); tour_finished { step, completed }.
                            tourHandlers.js is its Action for createActionHandler, which drops every Action while the tour is open.
    tourSteps.js            Pure: the tour's steps (legend, camera in camera play, the three mode buttons) from MESSAGES.tour.
    tourFlag.js             This browser has seen the tour (blocked storage counts as seen).
    QualityGovernor.js      Pure: smoothed frame rate under QUALITY.MIN_FPS for a while → one level down, never up.
    createQualityFlow.js    Applies a lower level (pixel ratio, snow, detect every Nth frame); quality_lowered.
    createCardHooks.js      CardMode hooks: items fly to spots, camera/backdrop, overlay, confetti, sound.
    createCardFlow.js       Card wiring on the frame loop: picker, start, hint, resize, capture after render.
    CardExport.js           The finished photo: re-letters it on name edits; Download.
    createCardSetup.js      Builds Card Mode for main.js (kept out of it for its 200-line limit): overlay, picker, preview,
                            HUD, export, CardMode + hooks, card flow, and the card / hide-me HUD buttons. main.js passes
                            the elements in.
    createGameHooks.js      RushGame hooks: hit pops a short-lived item at the hand, HUD, results, sound.
    createRaceSetup.js      Builds Gesture Race for main.js (kept out of it for its 200-line limit): two interpreters, RaceHud,
                            RaceResults, RaceGame + its hooks, and the race button wiring. main.js passes the elements in.
    createRaceHooks.js      RaceGame hooks: hit pops an item at that player's hand, split HUD, camera view, results, sound.
    cameraView.js           The shared full-screen camera view (card and race both use it).
    targetFeedback.js       Shared by the game and race hooks: the item that pops at a hit, target text and sounds.
    createChallengeFlow.js  Challenge links: start banner, replay the friend's seed, results link + copy; phone gate: copy,
                            email, native share, Try anyway; starts/stops the attract demo.
    deviceGate.js           Pure: phones/tablets (no mouse or trackpad) get the laptop-only screen.
    bestScore.js            Gesture Rush best score in localStorage (tolerates a throwing storage).
    practiceFlag.js         This browser did the Rush practice (blocked storage counts as done).
    createLeaderboardFlow.js Round end → submit a plausible camera-play score, then the top 10 + rank (or an error line);
                            🎲 reroll → new name label + the challenge link relinked (createChallengeFlow.relink).
    createKeyRoundTracker.js Pure: a scored key reached the playing game this round (RushGame.round) → it doesn't post.
    createRatingFlow.js     The 2-tap rating, once per browser; rating_given.
    playerName.js           Pure: random preset name ("Adjective Noun 1-99"), stored name, isPresetName;
                            createPlayerNameStore → { get, reroll } (main.js makes one).
    browserFlag.js          One "this browser did X" flag in localStorage; `whenBlocked` picks the answer when storage
                            can't be read. ratingFlag.js and practiceFlag.js are the rating and practice flags on top of it.
    ambientMode.js          The backdrop's moving layer runs in free play only; createAmbientFlow feeds it a wrapped clock.
    messages.js             User-facing text not tied to one item.
  gestures/            Hand input → Actions. No three.js, no DOM (except HandTracker).
    splitByPlayer.js     Pure: during a race, each frame's hands go to the player whose half of the picture they are in.
    HandTracker.js       Adapter: the ONLY file that knows MediaPipe's result format.
    GestureInterpreter.js Pure state machine: hold/repeat timing, wipe → blizzard, heart.
    HandCoach.js         Pure: which first-30-s hint to show (show a hand, hold a pose, too dark) until a gesture fires.
    WipeTracker.js       Pure per-hand wipe detector: open palm swept side to side.
    heartDetector.js     Pure geometry for the two-hand heart.
    gestureMap.js        Gesture name → Action. Data only.
    landmarks.js         Named landmark indices.
  input/               Other inputs: camera.js (getUserMedia), keyboard.js (keys → Actions), lightMeter.js (room
                       brightness from the camera; pure lightLevel.js: meanLuma, isDark with two thresholds).
  items/               Spawnable 3D items.
    catalog.js           Registry: item key → builder, size, motion, notes. Data only.
    builders/*.js        One file per item. Each returns a fresh THREE.Group.
    motions.js           Movement strategies (fall, pogo, float, fly to a card spot, tumble off the card, lunge at the camera).
    ItemManager.js       Lifecycle: spawn, place (fly to a card spot), reject (tumble off), step, melt, dispose.
    parts.js             Shared builder helpers (material, mesh, surfaceZ).
    itemScale.js         worldScale(def, scale, sizeFactor): the fixed size of a placed item.
  decor/               Free play's yard. Pure logic only (imports config, utils, itself).
    decorLayout.js       The spots (screen x, lift above the ground, size, base spot). Data only.
    DecorSession.js      Which spots are filled; a stacked spot opens once its base is filled; the hint.
    DecorScene.js        Phase machine: building → complete; offerItem → placed | rejected | ignored.
    AttractDemo.js       Pure: the attract loop's timeline: a spawn per spot in layout order, hold, melt, again (DEMO in config).
  card/                Card Mode domain. Pure logic + Canvas 2D only (imports config, utils, itself).
    CardMode.js          Phase machine: off → building → celebrating → countdown → capturing → preview;
                         a scare card goes building → scaring → capturing → preview (onLunge, onCrack at the peak, then capture).
    CardSession.js       Which spots of a layout are filled; the next-spot hint.
    templates.js         The layouts (Classic, Cozy, Party, Surprise!): spots, palette, frame style. Data only.
    cardGeometry.js      Card rect, card space → screen px, cover-fit camera → screen, export crops.
    paintCardFrame.js    Frame, title and name/date ribbon (framePainters.js: one band per style); an optional `crack` is painted after the band.
    crackPattern.js      Pure: the seeded Surprise! crack in card space; `photoCrack(template)` = its settled state for the photo.
    paintCrack.js        Canvas 2D: a crack at a growth fraction, with its impact starburst; chips falling or settled as gaps.
    composeCard.js       Builds the 1080×1350 PNG canvas: camera/night + 3D scene + frame.
    scareBeats.js        Pure: a scare's ordered beats from the lunge time (3 strip snaps, lunge, crack, capture).
    composeStrip.js      The Surprise! photobooth strip: 4 frames (3 snaps + the photo) stacked, title + name · date footer
                         (pure stripLayout + Canvas 2D).
    cardText.js          Name sanitising/storage and the card date.
  game/                Gesture Rush domain. Pure logic only (imports config, utils, itself).
    RaceGame.js          Phase machine: off → countdown → playing → (suddenDeath) → results for two players sharing one
                         target; offerAction (with `player`) → hit | wrong | ignored; the higher score wins.
    raceScoring.js       Pure: race points (final-seconds double points, a streak bonus every STREAK_AT-th hit), next streaks.
    raceTypes.js         RacePhase, RaceHooks typedefs (types only).
    RushGame.js          Phase machine: off → (practice) → countdown → playing → results; offerAction → hit | wrong | ignored.
    RushPractice.js      The untimed practice targets before a browser's first round.
    rushTypes.js         RushPhase, RushStats, RushHooks typedefs (types only).
    rushScoring.js       Streak multiplier, per-target time limit, points.
    rushTargets.js       Next target (item gesture, or a rare 🫶 / 👋 bonus) with an injected rng; matchesTarget.
    TargetQueue.js       One-target lookahead over pickTarget: the current target plus the `upcoming` one (the Next pill).
    finalSeconds.js      Pure: which final second (FINAL_S…1) a clock step crossed, for the urgency ticks.
    dailyChallenge.js    Pure: the UTC day ('YYYY-MM-DD'), its Daily Rush seed, and which day (today / yesterday) a seed is.
    maxScore.js          Pure: the highest score a 60 s round can reach (isPlausibleScore); mirrors submit_score's check.
    challenge.js         Challenge links: `?c=<score>-<seed36>&n=<name>` in; out as `/c?c=…` (tamper-safe), who won.
    challengePreview.js  The `/c` preview: meta (title, urls), og HTML page (escaped), Satori card tree; homeShareTags:
                         the home page's absolute share tags (card image, og:url, canonical), which vite.config.js
                         adds at build time on Vercel (VERCEL_PROJECT_PRODUCTION_URL; none locally or in CI).
  share/               downloadBlob.js saves the finished PNG through a temporary download link; nativeShare.js opens
                       the system share sheet with an injected navigator (AbortError = cancelled, not an error).
  net/createEventLog.js Product-test funnel events → Supabase `events` table (insert-only); no-op without env vars.
  net/createLeaderboard.js Gesture Rush leaderboard → Supabase RPCs `submit_score` / top 10 / daily top 10; never rejects (null on failure
                       or after LEADERBOARD.TIMEOUT_MS).
  supabase/            migrations/: the leaderboard migration (scores table, submit_score, top_scores; the events
                       table was made by hand) and the daily migration (scores.day, submit_score's p_day + day rank,
                       top_daily_scores). leaderboardSql.test.js keeps the SQL in step with config and maxScore.
  effects/             Scene effects with their own lifecycle: Snowfall, ParticleBursts, HeartShower, HandCursors,
                       AmbientSky (aurora clock, ChimneySmoke, ShootingStar, twinkle clock; pure: smokePuff, shootingStarPath).
                       HandCursors draws each cursor's hold-charge ring; AmbientSky.setFlow / Snowfall.setFlow follow the
                       Rush multiplier (ambientMode.flowLevel), and AmbientSky.breakFlow cuts the aurora.
  scene/               Stage (renderer/camera/lights/coords), environment (static backdrop: hills + instanced pines,
                       cabin, fairy lights, twinkling stars, moon), aurora, twinklePoints, textures, shapes;
                       pure: hillProfile, fairyLights.
  ui/                  DOM widgets: Tour (the ONLY file that imports driver.js), Toast, StartScreen, HandOverlay, SpotHint, CardOverlay, LayoutPicker,
                       Countdown, CardPreview, CardHud, GameHud, GameResults (+ LeaderboardPanel), RaceHud, RaceResults
                       (hudHelpers.js: pop/shake helpers they share; raceHalf.js: one player's half of the RaceHud), PhoneGate (laptop-only screen with a share button;
                       `body.phone-gated` while shown), CoachHint. index.js re-exports them for main.js (it creates nothing).
  audio/Sfx.js         WebAudio synth + named sound recipes.
  utils/math.js        Pure helpers (randFloat, pick, clamp, easeOutBack).
  utils/seededRng.js   Repeatable rng (mulberry32): a Rush round's seed replays its targets; card decorations.
  utils/readWithProgress.js A download's bytes with progress (the hand model's percentage on the start screen).
```

### Data flow (one frame)

```
video → HandTracker.detect() → HandFrame
      → GestureInterpreter.update(frame, now) → { actions, cursors, label }
      → dispatch(action)  (createActionHandler)
      → HeartShower / Snowfall + Toast + Sfx + ParticleBursts
keyboard → keyToAction() → dispatch(action)     ← same path, same Actions

Free play (no card, no game): a spawn builds the yard instead of dropping an item.
dispatch(spawn) → decor.offerItem(item, from)  (DecorScene: pure phase machine + DecorSession)
      → hooks (createDecorHooks): onPlace → items.place (fly to spot, pinned) | onReject → items.reject (tumble)
      → yard full → onComplete → confetti + cheer; it stays until melt → items.meltAll + decor.reset
Starting a card (C) or the game (G) melts the yard and resets it; decorFlow.update shows the next spot.

Card Mode (card.phase !== 'off'): the same Actions take a detour.
dispatch(spawn) → card.offerItem(item, from)  (CardMode: pure phase machine + CardSession)
      → hooks (createCardHooks): onPlace → items.place (fly to spot) | onReject → items.reject (tumble)
      → card full → celebrating → countdown → capturing → hooks.onCapture → cardFlow.requestCapture()
      → cardFlow.afterRender(): composeCard (camera + WebGL canvas) → CardExport → CardPreview
A scare card (`finale: 'scare'`) swaps celebrating + countdown for `scaring`: its last-only snowman flies in and lands, a still
beat (`SCARE.STILL_S`) passes, counted from the landing on the first scare and from the retake on a retake, then
`hooks.onLunge({ spot })` (angry face, roar, shake, `lunge` motion), `hooks.onCrack({ spot })` at the lunge's peak
(`lungeAt + LUNGE_S`, once per scare; the overlay cracks live, with a crack sound), and capture at the player's reaction
(`CARD.SCARE`). `CardExport` re-letters the photo with the settled crack (`photoCrack`), so every name edit keeps it.
Hide me keeps the crack; a new card, a retake's scare and leaving Card Mode clear it (`createCardHooks`).
Retake replays the scare; a last-only spot offered early tumbles off (`MESSAGES.cardLast`).
The beats come from `scareBeats`: `hooks.onSnap({ index })` fires 3 times (just before the lunge, mid-lunge, at the peak);
createCardFlow reads each snap after render like the photo, and when all 3 are there CardExport offers the 4-frame
strip (`composeStrip`, `magic-hands-strip.png`) beside the card.

Gesture Rush (game.isActive): spawn / hearts / blizzard go to game.offerAction(action) while playing,
and are dropped during the countdown and results (melt is always dropped).
      → hooks (createGameHooks): onHit → items.spawn(…, { lifetimeS }) + burst + "+N" | onWrong → shake + boop
        onHit plays `streakHit` (a pentatonic step per streak) and, on `isTierUp`, `tierUp`; a lost streak of
        FLOW.BREAK_MIN_STREAK+ shakes the scene and cuts the aurora; onFinalSecond (last GAME.FINAL_S) ticks the clock.
        onTarget carries `upcoming` (TargetQueue's lookahead), shown as the HUD's Next pill.
      → while playing, ambientFlow lifts the aurora and snow speed with the multiplier (FLOW in config)
      → 60 s up → results → bestScore.recordScore → GameResults
Each round has a seed (RushGame.start(seed)); the same seed asks for the same targets while hits come at
the same moments. A page opened from a challenge link (`?c=…`) replays that seed for every round
(createChallengeFlow.challengeSeed), and the results offer a link to the round just played.
G → gameStart, Esc → leave (exits the game if one is active, else the card). The two modes never overlap.
D / the Daily button → gameDaily: the round's seed is `dailySeed(dailyDay(now))` (UTC), so everyone gets the same targets
that day; leaderboardFlow sends the day (`dailyDayOfSeed`, today or yesterday) and shows a Daily tab beside All time.
A browser's first round starts with practice (RushGame 'practice' phase, practiceFlag): 3 untimed targets, then
the countdown; Skip → gameSkipPractice. Practice draws nothing from the round's rng, so challenges stay fair.

Gesture Race (race.isActive): two players share one target and one 60 s clock, each on their half of the camera picture.
V / the Play together button → raceStart; Esc / Exit → raceExit. createHandInput runs one GestureInterpreter per player
(`interpreters`) on that player's hands (gestures/splitByPlayer) and stamps each Action with `player`; the keyboard does
the same with Shift for player 1. createActionHandler sends spawn / hearts / blizzard to race.offerAction while it plays.
      → hooks (createRaceHooks): onHit → items.spawn at the hand (targetFeedback) + "+N" on that half | onWrong → shake + boop
        onHit also carries `streakBonus` (+RACE.STREAK_BONUS every RACE.STREAK_AT-th hit in a row, a flame on that half);
        the last RACE.DOUBLE_S score double (onDoublePoints once, a 2× badge); the last RACE.FINAL_S tick.
      → time up → a tie goes to `suddenDeath` (next hit wins; RACE.SUDDEN_DEATH_MAX_S caps it as a tie)
      → results (RaceResults: winner or tie). There is no leaderboard, rating or challenge link for a race, and
        the yard, card and game never run beside it (decorFlow.isFreePlay and ambientMode both stop for it).
Four cursors, two colours: CURSOR_COLORS is [yellow, cyan, yellow, cyan]. Solo play uses slots 0 and 1 for hands 1 and 2;
in a race createHandInput puts player 0's cursors in slots 0 and 2 and player 1's in 1 and 3 (holes are `undefined`, which
HandCursors.set hides), so each player keeps their colour whatever the hand count. While one mode runs, the other mode's
interpreter(s) read an empty frame each frame, so no stale hold fires when the mode changes.
After a hit on an item target both players get the held-pose grace for that item: the slower player's late correct pose is
ignored, not scolded. Four-hand detection costs frames: it may lower the quality level (QualityGovernor), and the governor
never raises it again in that session.

Leaderboard and rating: a round end calls createGameHooks' `onRoundEnd(stats)` (after `results.show`; a rejection is
logged), which main.js points at `ratingFlow.onRoundEnd` and `leaderboardFlow.onRoundEnd`. leaderboardFlow submits only
camera play with a plausible score, then shows the top 10 and the player's rank; a failed call shows an error line.
Keyboard-only play never posts, nor does a keyboard-assisted round: main.js passes every keyboard Action through
createKeyRoundTracker, and a scored key (spawn / hearts / blizzard) that reaches the playing game marks that round
(keys stay usable; the next round clears the mark). The board shows each name's best score and ranks players (distinct
names), not rounds; `submit_score` takes at most 60 scores a minute across all players. ratingFlow asks once per
browser (ratingFlag) and sends `rating_given`. The server re-checks every score in `submit_score`, so the client
checks are courtesy, not security. The player's name lives in one createPlayerNameStore (playerName.js); only
`results.setName` writes its label, and a reroll also relinks the results' challenge link.

Funnel events (config EVENTS): main.js makes one createEventLog from VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY
and hands `track` to createStartup, createChallengeFlow, createGameHooks, createCoachFlow, createRatingFlow
(`rating_given`), createTourFlow (`tour_finished` { step, completed }), createRaceHooks (`race_finished` { scores }) and createQualityFlow
(`once` to createHandInput). `bindErrorReport` sends `js_error` (window errors, unhandled rejections, a lost WebGL
context) through the same `track`: at most `ERRORS.MAX_PER_PAGE` per page, each kind+message once, messages cut to
`ERRORS.MESSAGE_MAX_CHARS` with URL queries and hashes removed.
On the laptop-only screen createChallengeFlow sends `phone_gated` { challenged } before the gate shows,
`gate_link_sent` { method: 'copy' | 'email' | 'share' } (a share only once the sheet reports it sent; a refused share
that copies instead counts as 'copy') and `gate_try_anyway` { challenged } when the visitor plays on the phone anyway.
Each event is a row {name, props: {…, session, env}}; a failed send is dropped. Never send a player's name.

Link previews: a challenge link goes out as `https://<host>/c?c=…&n=…`. Chat crawlers don't run JS, so on Vercel
`/c` is rewritten to `api/c`, which returns HTML with og: tags (`game/challengePreview`) and sends people on to
`/?c=…` with a script (`location.replace`, not a meta refresh, which crawlers would follow; no referrer, so the
name never reaches the game page); its `og:image` is `api/og`, which draws the card with satori + resvg. Both
functions read the link with `readChallenge`, so a broken link gets the default page and card, and its og:url is
`/c` itself (`/` gets its card image only in a Vercel build). The plain home link shares with the generic `api/og` card:
vite.config.js adds og:image, og:url and the canonical link from `VERCEL_PROJECT_PRODUCTION_URL` (game/challengePreview.homeShareTags). The phone gate sends a challenge on as its `/c` link too.

Laptop-only screen (phones/tablets, deviceGate): createChallengeFlow shows PhoneGate and starts `demoFlow`.
      → each frame demoFlow.update(dt) → AttractDemo.update(dt) → spawn / melt Actions → dispatch(action)
      → free play's yard builds itself (DecorScene + createDecorHooks), celebrates, melts, and the loop starts again
`DEMO` sets the timing; `REPEAT_GAP_S` > `DECOR.REPLACE_GRACE_S`, or DecorScene ignores the second 🍬 / 🎁 as a held
pose. No camera, no model download, and silent: Sfx stays locked until a user gesture, and nothing on the gate unlocks
it. The next-spot hint is off while the demo runs (decorFlow.isFreePlay). Share button: share/nativeShare (hidden
without `navigator.share`; a closed sheet is not an error; a refused share copies the link instead).
Try anyway: demo.stop() (items.meltAll + decor.reset) → gate hidden → the normal start screen; `gate_try_anyway`.
```

Newbie tour: createStartup calls `onFreePlay` after plain Start or keyboard-only (not after a mode shortcut); createTourFlow
starts the tour unless tourFlag is set. While it is open createActionHandler drops every Action (nothing builds under the
overlay) and createCoachFlow is paused (`isPaused`), so the first tour delays the coach's clock. `Tour` leaves out steps
whose part isn't laid out (the cheat sheet in narrow windows) and keeps the spotlit buttons unclickable. Closing it any way (Done,
Esc, ✕, a click outside) sets the flag and sends `tour_finished`. `?` / ❓ → `tourStart`, refused while a card, Rush or a
race is on.

Then every frame (app/createFrameLoop): `qualityFlow.update → handInput.update → coachFlow.update → demoFlow.update → decor.update → card.update → game.update → gameHud.render → race.update → raceHud.render → ambientFlow.update → snow.update → items.update → bursts.update →
hearts.update → cursors.update → cardFlow.update → decorFlow.update → stage.render → cardFlow.afterRender`. `afterRender` must stay
right after `stage.render()`: three.js clears the WebGL canvas once the frame is composited, so the
photo has to be read in the same task.

### Coordinate systems

- **NormPoint**: camera image space, `0..1`, origin top-left, **not mirrored**.
  Inputs and the gesture layer only ever use this.
- **World**: three.js units. Convert with `stage.toWorld(normPoint)`, which also
  mirrors x (selfie view). Never convert anywhere else.
  In Card Mode, while the camera fills the screen (`object-fit: cover`), `createCardHooks` (and, for a race, `createRaceHooks`, both through `app/cameraView.js`) calls
  `stage.setCoverSource(bgVideo)` so `toWorld` maps through `coverToView` (the cropped, mirrored
  video the player sees); it is cleared (`null`) otherwise, and free play keeps the plain mapping.
- **Card space**: `0..1` inside the 4:5 card rect, origin top-left, as seen on screen (not mirrored).
  `stage.cardToWorld(p)` for 3D, `cardToScreen(p, stage.cardRect())` for CSS px.
- **Yard spot**: screen `x` (`0..1`, as seen) plus a `lift` above the snowy ground. `stage.groundToWorld`
  for 3D, `stage.groundToScreen` for CSS px. A stacked spot's `lift` is written in its base item's
  builder units; `app/DecorPlacement` turns it into world units.

## SOLID, applied here

**S: Single responsibility.** One module, one reason to change.
- `GestureInterpreter` decides *what* the user meant; it never spawns, plays
  sound or touches the DOM. `createActionHandler` decides *how* to react.
- `ItemManager` handles lifecycle only. What an item looks like lives in its
  builder; how it moves lives in `motions.js`; sound/toasts live in the action handler.
- If a change needs "and" to describe a module's job, split it.

**O: Open/closed.** Extend by adding data or a new file, not by editing switch statements.
- New item → new builder + one row in `catalog.js`.
- New single-hand gesture → one row in `gestureMap.js`.
- New movement → one entry in `MOTIONS`.
- New sound → one entry in `RECIPES` (`Sfx.js`).
- New action → one handler in `createActionHandler.js` + its type in `types.js`.

**L: Liskov substitution.** Anything registered in a table must honour the contract:
- Builders return a **new** `THREE.Group`, origin at the item's **base**
  (y = 0 is the ground contact point), optional `userData.tick(t, dt)`, optional `userData.setAngry(isAngry)` (the snowman; used by the
  Surprise! scare), no side effects.
- Motions implement `{ minLift(scale), step(obj, state, dt, t, world), init?(state) }`
  and only touch `obj.position` and `state`.
- Every Action producer emits the shapes in `types.js`. Positions are always NormPoints.

**I: Interface segregation.** Depend on the smallest thing you need.
- Pass `stage.scene` when a module only adds objects; pass `stage` only when it
  needs `viewSize`/`groundY`/`toWorld`.
- Pure functions take plain data (`isHandHeart(a, b, aspect, opts)`), not whole objects.

**D: Dependency inversion.**
- Modules receive collaborators through constructor/function parameters with
  sensible defaults (`new GestureInterpreter({ timing, detectHeart })`).
  They never reach for globals or `document.getElementById`.
- Only `main.js` creates concrete instances and touches DOM ids. The two documented exceptions are
  `app/createRaceSetup.js` and `app/createCardSetup.js`, which receive their DOM elements from `main.js` and create
  the race / card modules.
- Third-party specifics stay behind one adapter: MediaPipe → `HandTracker`
  (+ `HandOverlay` for drawing). Swapping the tracker must not touch `gestures/GestureInterpreter.js`.

## Coding rules

### Structure
1. **Files ≤ 200 lines, functions ≤ 40 lines.** Over that, extract a helper or a module.
2. **One exported class or one cohesive group of functions per file.** File name = main export
   (`PascalCase.js` for classes, `camelCase.js` otherwise).
3. **Layer imports go one way:** `main.js → app → (gestures | input | items | effects | ui | audio | card | game | share | net) → (scene | utils | config)`.
   - `gestures/` and `input/` must not import three.js or `items/`/`effects/`.
   - `card/` imports only `config`, `utils` and itself (pure logic + Canvas 2D, no three.js, no DOM ids).
   - `game/` imports only `config`, `utils` and itself (pure logic, no three.js, no DOM).
   - `decor/` imports only `config`, `utils` and itself (pure logic, no three.js, no DOM).
   - `net/` (two modules: createEventLog, createLeaderboard) imports only `config` (each gets `fetch` injected;
     no DOM, no globals).
   - Two documented sideways imports, both into pure `card/` code: `ui/CardOverlay` and `ui/LayoutPicker`
     → `card/paintCardFrame` (the live frame and the export share one painter), and `scene/Stage`
     → `card/cardGeometry` (Stage owns coordinate conversion; the card rect math is pure). Add no others.
   - `api/` is a server entry like `main.js`: it may import `game/`, `config` and `app/messages.js` only (nothing that
     touches the DOM, three.js or MediaPipe), and runs in plain Node, so `config.js` must load outside Vite.
   - `config/` (input.js, play.js) is part of the config layer: only `config.js` imports it, and it imports nothing
     outside `config/`.
   - Lower layers never import `main.js` or `app/`.
   - No circular imports.
4. **No new globals and no module-level mutable state**, except the lazy texture cache in `scene/textures.js`.

### Values and naming
5. **No magic numbers in logic.** Tuning values go in `config.js`; module-local constants go
   in `UPPER_SNAKE_CASE` at the top of the file with a comment on what they mean.
   Pure visual geometry inside a builder (radii, offsets) may stay inline.
6. **Freeze shared tables**: `Object.freeze` for config, catalogs and maps.
7. **Names say what, units say how much**: `HOLD_MS`, `LIFETIME_S`, `dt` (s), `now` (ms), `t` (s).
   Booleans read as questions (`isPalm`, `melting`).
8. **Private by default**: use `#private` fields/methods; expose only what callers use.

### Behaviour
9. **Pure where possible.** Decision logic (gestures, keyboard mapping, geometry checks)
   takes time and data as arguments and returns results. No `Date.now()`/`performance.now()`
   inside pure modules; the caller passes `now`.
10. **Every per-frame module exposes `update(dt, t[, now])`** and is called from `app/createFrameLoop`.
    Don't clamp `dt` yourself; the loop already caps it at `MAX_FRAME_DT`.
    Explained exceptions: `qualityFlow.update(dt)` takes the real, uncapped frame time (slowness is what it measures);
    `handInput.update(now)` needs only the clock MediaPipe's video mode reads and returns the frame's
    `{ hands, fired }`, which `coachFlow.update(now, frame)` reads; `demoFlow.update(dt)`, `decor.update(dt)`, `card.update(dt)` and `game.update(dt)` and `race.update(dt)` need no `t`; `gameHud.render(game)` and `raceHud.render(race)`
    only draws the game's state (no time of its own); `cardFlow.update()` and `decorFlow.update()` take no
    time at all (they only mirror the next-spot hint), and `cardFlow.afterRender()` runs
    after `stage.render()` (see the frame order above).
11. **Dispose what you create.** When removing a mesh, dispose its geometry and material.
    Never dispose shared resources (textures from `scene/textures.js`, `HeartShower`'s shared geometry).
12. **No allocation-heavy work in hot loops** (snow, bursts): reuse typed arrays; avoid creating
    objects per particle per frame.
13. **Fail loudly at boundaries, quietly inside.** Throw on programmer errors (unknown item key).
    Catch only at user-facing edges (camera start, model load) and show a readable message.
    Never swallow an error without a comment explaining why.
14. **User-facing text** lives in `app/messages.js` or the item's `notes` in the catalog. Not inline in logic.

### Documentation
15. **JSDoc every export**: one line on what it does, `@param`/`@returns` with types when not obvious.
    Reuse typedefs from `types.js` via `import('../types.js').X`.
16. **Comments explain why, not what.** Delete comments that restate the code.

### Dependencies
17. **Pin runtime dependencies exactly** (`three`, `@mediapipe/tasks-vision`). Upgrading is a
    separate change, tested in the browser with a real camera.
18. **No new dependency without a reason** written in the PR/commit. Prefer a 20-line helper over a package.
19. Load code from npm through Vite. No CDN `<script>` tags. MediaPipe WASM is served by the
    plugin in `vite.config.js`.
    `satori` and `@resvg/resvg-js` (server only, `api/og`, both MPL-2.0) render text to a PNG on the server, which a
    20-line helper can't do; SVG previews don't show in Zalo or Facebook. `@vercel/og` was dropped: its 0.x pulls in
    sharp with open CVEs and its 1.x can't load in plain Node.
    `driver.js` (MIT, ~15 KB gzipped + 2 KB CSS, no dependencies) draws the newbie tour's spotlight and popover and handles placement,
    resizes and the keyboard; only `ui/Tour.js` imports it. Shepherd.js and Intro.js are AGPL.

## Testing rules

20. **Every pure module has a `*.test.js` next to it.** Today: `heartDetector`, `WipeTracker`, `GestureInterpreter`,
    `gestureMap`, `keyboard`, `motions`, `CardMode`, `CardSession`, `templates`, `cardGeometry`,
    `cardText`, `crackPattern`, `scareBeats`, `composeStrip`, `RaceGame`, `raceScoring`, `TargetQueue`, `finalSeconds`, `dailyChallenge`, `splitByPlayer`, `hudHelpers`, `RushGame`, `rushScoring`, `rushTargets`, `challengePreview`, `bestScore`, `decorLayout`, `DecorSession`,
    `DecorScene`, `itemScale`, `DecorPlacement` (with a fake stage), `seededRng`, `challenge`, `deviceGate`,
    `ambientMode`, `hillProfile`, `fairyLights`, `twinklePoints`, `smokePuff`, `shootingStarPath`, `scrubInsightsEvent`,
    `createEventLog`, `createErrorReport`, `readWithProgress`, `lightLevel`, `HandCoach`, `RushPractice`, `practiceFlag`, `QualityGovernor`,
    `maxScore`, `playerName`, `createLeaderboard`, `browserFlag`, `createKeyRoundTracker`, `AttractDemo`, `nativeShare`, `leaderboardSql` (supabase/),
    plus `api/c` and `api/og` (the og test renders a real PNG; `c.test` also loads both entries in plain Node), `createActionHandler` (yard, card and game actions), `createChallengeFlow`, `createStartup`,
    `createGameHooks`, `createRaceHooks`, `createHandInput`, `createCoachFlow`, `createQualityFlow`, `createLeaderboardFlow`, `createRatingFlow`, `createTourFlow`, `tourSteps`, `tourFlag`, `createDemoFlow` and `createFrameLoop`, with fakes.
21. **Test behaviour, not internals**: feed frames/keys in, assert Actions/labels out.
    Inject short timings and fake detectors (see `GestureInterpreter.test.js`).
22. **Bug fix = failing test first**, then the fix, when the bug is in testable logic.
23. three.js/DOM/WebAudio modules aren't unit tested. Verify them in the browser
    (keyboard mode is enough for items and effects; gestures need a real camera).
24. **Smoke tests** (`e2e/*.e2e.js`, not `*.spec.js`, which Vitest would run) play the production build with the
    keyboard in headless Chromium: the newbie tour once (then the flag is preset), build the yard, make a card, play a Rush round to the results. A phone journey
    (`e2e/phoneGate.e2e.js`) runs touch-only (`isMobile` + `hasTouch` make `(any-pointer: fine)` false): the gate
    shows, the yard builds itself behind it with no key pressed, Try anyway brings back the start screen. They fail on
    any console error or a request to another host. `e2e/fakeBackend.js` answers Supabase (the build points at a
    fake host, so no run writes to the real project) and stubs Vercel's scripts and the web font. Keep them few
    and on whole journeys; logic belongs in unit tests. They read the DOM ids in `index.html` (`#phone-gate*` too) and the hint's
    key badge, so a renamed id or a changed journey (a new yard spot, a new practice step) updates them too.
    Waits follow the page (press until the hint moves or the score changes) and are measured in game time
    (`e2e/gameClock.js` mirrors the frame loop's capped clock), never fixed sleeps: under software WebGL a CI
    runner can drop below 20 fps, and game time then runs slower than the wall clock. For the same reason
    they render at a 0.4 device scale factor (same layout, fewer pixels) and run one page at a time.

## Recipes

**Add an item (e.g. 🦌 reindeer)**
1. `src/items/builders/reindeer.js` exporting `buildReindeer()`: a new Group, base at y = 0.
2. Add `reindeer: { build, emoji, color, size, motion, notes }` to `items/catalog.js`.
3. Make it reachable: a row in `gestures/gestureMap.js` and/or a key in `input/keyboard.js` (+ its test).
4. Give it a spot in `decor/decorLayout.js` (+ its test's counts), or it can only appear on a card or in the game.
5. Update the legend in `index.html`.

**Add a gesture**: MediaPipe's built-in names are `Open_Palm`, `Closed_Fist`, `Victory`, `Thumb_Up`,
`Thumb_Down`, `Pointing_Up`, `ILoveYou`. For those, add a row in `gestureMap.js`. For a custom pose,
write a pure detector like `heartDetector.js` with tests, and call it from `GestureInterpreter`.

**Add an effect**: a class in `effects/` with `update(dt, t)`, constructed in `main.js`, triggered
from a handler in `createActionHandler.js`.

**Add a card layout (e.g. ❄️ Frosty)**
1. Add a `template({ id, name, emoji, title, palette, frame, spots, finale })` entry to `card/templates.js`.
   Spots are card space (0..1, top-left origin) where the item's base lands, in hint order. Keep them
   on the card and out of `CARD.FACE_ZONE` (`templates.test.js` checks both); bottom-row items stand
   on y ≈ 0.93–0.95 so they sit just above the name ribbon.
   For a scare finale set `finale: 'scare'` and make the final spot the only one with `last: true`.
2. Reuse a frame style (`candy`, `pine`, `confetti`) or add a painter to `card/framePainters.js`
   (and to the style list in `templates.test.js`).
3. Nothing else: the picker, overlay and export read the template. Check it in the browser at
   a landscape and a portrait size, then look at the exported PNG.

**Change the yard** (free play's scene): edit `decor/decorLayout.js`. A spot is `{ id, item, x, lift, size, base }`;
`x` is screen 0..1 as seen, `lift` is in the base item's builder units (0 on the ground), `base` names the spot
it stands on (filled first). The yard is tuned for a 16:10 view and shrinks in narrower windows (`DECOR` in
`config.js`). Check it in the browser at a landscape and a portrait size.

**Tune feel**: change `config.js` only.

## Definition of done

- [ ] `npm run check` passes (tests + build), no new console errors.
- [ ] `npm run test:e2e` passes when the change touches wiring, the DOM or a journey (CI runs it on every PR).
- [ ] New logic has tests; new contracts are documented in `types.js` or JSDoc.
- [ ] Checked in the browser (`npm run dev`), keyboard mode at minimum.
- [ ] No rule above broken, or the exception is explained in a comment.
- [ ] Legend in `index.html` and this file updated if gestures, keys or structure changed.
