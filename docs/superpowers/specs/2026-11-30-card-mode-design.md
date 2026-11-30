# Card Mode: build a Christmas card with your hands

Status: draft for approval · 2026-11-30

## Intent

Turn Magic Hands from a toy you watch into something people **make and post**.
In Card Mode, every gesture sends its 3D item into a matching spot on a
Christmas card layout, like fitting puzzle pieces. When the card is full,
the app celebrates, counts down so the player can pose, takes the photo,
and hands them a finished, good-looking card to share on social media.

The player is **in** the card: the camera image is the background and the
items frame them. People share photos of themselves far more than illustrations.

Success: a first-time player fills a card in under a minute without
instructions, likes how it looks, and shares or downloads it.

## Goals

1. **Card Mode** alongside today's free play (free play stays unchanged).
2. **Three layouts**: Classic, Cozy, Party. Each defines its spots, frame
   style and title style. The player picks one when starting a card.
3. **Typed spots**: each spot accepts exactly one item kind (tree spot only
   takes a tree). A gesture fills the matching empty spot.
4. **Hint**: the next empty spot glows and shows the gesture emoji that fills it.
5. **Wrong item** (its kind has no empty spot): the item bounces off and a
   playful toast says so ("Not that one! 🙈"). It does not stay on the card.
6. **You in the card**: in Card Mode the camera fills the screen behind the
   3D layer; the snowy ground/forest backdrop is hidden; snow keeps falling.
7. **Items frame the player, never cover them**: spots sit around the edges
   (top corners and along the bottom), leaving the centre clear for the face.
8. **The ending**: last spot filled → confetti + "Merry Christmas!" title
   drops in → "Smile! 3‑2‑1" countdown → flash + shutter sound → capture.
9. **Preview** after capture: the card image, a name field (prefilled from the
   last use, stored locally), the date, and buttons **Share**, **Download**,
   **Retake** (re-run the countdown with the same card), **New card**.
10. **Export**: PNG, 1080×1350 (4:5 portrait). Includes the camera frame
    (mirrored, as seen), the 3D items and snow, and the 2D frame/title/name/date.
11. **Hide me** toggle: replaces the camera with the snowy night backdrop,
    in the live view and in the export. Card Mode also works without a camera
    this way (keyboard keys fill spots).
12. **WYSIWYG**: on screen, the 4:5 card area is shown as a centred rectangle;
    outside it is dimmed. What's inside the rectangle is what gets exported.

## Non-goals (this round)

- Face filters (Santa hat/beard tracking the face).
- Item combinations (star hopping onto the tree, etc.).
- Uploading images anywhere, accounts, galleries, or posting via platform APIs.
- Other export formats (9:16 story, square). Templates must make adding them easy.
- A layout editor.

## Anti-goals (failure even if it "works")

- Items covering the player's face.
- A blank or black export (WebGL canvas cleared before capture).
- Any image leaving the device without the player tapping Share/Download.
- A card that looks unfinished: misaligned spots, cut-off text, mismatched mirror
  between what was seen and what was saved.

## Constraints

- Follow `AGENTS.md`: SOLID layering, composition only in `main.js`, pure logic
  unit-tested, tuning in `config.js`, text in `app/messages.js`, pinned deps,
  no new dependencies unless justified.
- Camera requires localhost or https; phones require the app to be hosted on https.
- three.js clears its canvas after compositing; capture must read the WebGL
  canvas right after a render in the same task.
- `navigator.share({ files })` is only on some browsers (mostly mobile). When
  `navigator.canShare({ files })` is false, Share falls back to Download plus
  copying a caption with hashtags to the clipboard.
- The video is shown mirrored; the exported image must be mirrored the same way.
- Spots are defined in card space (0..1 within the 4:5 rectangle) so they
  survive any window size; Stage converts card space to world space.

## Approaches

**A. 3D items in the live scene; compose the PNG at capture time. (Picked)**
Camera `<video>` is a full-screen CSS layer behind the transparent WebGL canvas.
Items fly to spot positions in the 3D scene and keep animating. At capture, a 2D
canvas (1080×1350) draws: the cropped mirrored video frame (or the night
backdrop), the WebGL canvas cropped to the card rectangle, then the frame,
title, name and date with Canvas 2D text.
Why: reuses everything, keeps items alive and 3D, crisp text, lowest risk.

B. Everything inside three.js (VideoTexture background, frame as textures),
export via a 1080×1350 render target. Single source of truth, but text quality
and frame styling are harder, and the live view would need a second camera setup.

C. Flat 2D card from item snapshots (sprites/emoji). Simplest, but loses the 3D
items' life, which is the project's charm.

## Decided (with the player)

- Puzzle model: items snap into a card layout (not recipe crafting).
- The player is in the card (camera background), with a Hide me fallback.
- Spots typed per item; next-spot hint; wrong item bounces off with a toast.
- Spots around the edges; centre kept clear.
- Ending: confetti → title → Smile 3‑2‑1 → flash → capture → preview.
- Three layouts chosen before starting; 4:5 portrait export; name + date on card.
- Approach A.

## Calls made by the designer (correct if wrong)

- **Entering Card Mode**: a "🎴 Make a card" button on the start screen and in
  the HUD, plus key `C`. The layout picker appears first (three choices).
  `Esc` leaves Card Mode back to free play.
- **Thumbs down 👎 in Card Mode** empties the card and starts over with the same
  layout. Hearts 🫶 and blizzard 🙌 still work as effects and appear in the
  photo if active at capture.
- **Spot count**: 5–6 spots per layout, chosen from the six existing items.
  A layout may use an item kind twice (e.g. two trees). "Next hint" = the first
  empty spot in the layout's order.
- **Filled spot**: the item flies (≈0.6 s arc) from the hand to the spot, lands
  with a squash, then idles in place (no gravity, no lifetime melt) until the
  card is reset.
- **Wrong item**: spawns at the hand, gets a sideways kick, falls off-screen and
  is removed (reuses the existing fall motion + melt).
- **The 3D backdrop** (ground, forest, moon, stars) hides in Card Mode unless
  Hide me is on; snow and effects stay visible.
- **Name** stored in `localStorage` (wrapped in try/catch, optional). Nothing else
  persisted. Date format: local long date, e.g. "30 November 2026".
- **Caption** copied on desktop share fallback:
  "Made my Christmas card with my hands 🎄✨ #MagicHands #MerryChristmas".
- **Posing is safe**: gesture actions are paused from the moment the card is
  complete until the preview closes, so a ✌️ or 👍 pose doesn't spawn items.
- **Only the card is captured**: hand cursors, the camera preview box, legend,
  labels and spot hints are not in the export (they're DOM or hidden before the
  capture render).
- **Free-play behaviour is untouched** outside Card Mode.

## Left to the builder

- Exact spot coordinates, item sizes in spots and frame artwork per layout
  (must respect goal 7 and look intentional).
- Title wording and colours per layout (Fredoka is already loaded).
- Confetti implementation (reuse `ParticleBursts` or a new effect).
- Sound recipes for countdown beeps and shutter.
- Module names/placement following AGENTS.md layering.
