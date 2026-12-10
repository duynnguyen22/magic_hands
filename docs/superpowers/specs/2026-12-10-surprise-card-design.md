# Surprise! card — design

Date: 2026-12-10 · Status: approved in conversation (interview), ready for a plan
Extends: `2026-11-30-card-mode-design.md`

## Intent

A fourth Card Mode layout, **Surprise! 😱**, whose last item turns on the player: the snowman lands,
comes alive and lunges at the camera with a roar. The photo is snapped at the scare's peak, so the
keepsake is the player's startled, laughing face. It is a **playful jump-scare they laugh at**, picked on
purpose from the layout picker, so the player knows something is coming ("brace yourself"), not a prank.

## Goals

- A new layout in the picker next to Classic, Cozy and Party, named "Surprise!".
- The snowman is always the last item, and placing it triggers the scare.
- The scare: a short still beat, then the snowman turns angry and lunges from one side toward the
  camera, growing large, with a roar and a screen shake.
- The photo is taken automatically shortly after the lunge peaks; no 3-2-1 on this card.
- The player's face stays clear (the snowman bursts in from one side, outside `CARD.FACE_ZONE`).
- After the photo the snowman returns to its spot, and the preview, name ribbon and download work as
  on every card.

## Non-goals

- No pranking a friend, no hidden or random scare on the other cards.
- No new character model: the existing snowman is made angry (eyes, brows, mouth, raised arms).
- No second image in the preview (the "posed + reaction" option C was declined).

## Anti-goals

- Nothing actually frightening or gory: cartoonish, Christmas-safe, fine for kids.
- The scare never covers the player's face in the photo.
- The other three cards behave exactly as today.

## Decisions made in the interview (the user's)

- Tone: playful jump-scare they laugh at.
- What happens: the snowman comes alive and rushes at the camera.
- Audience: the player who picks the card; it is a labelled layout called "Surprise!".
- Photo: snap the reaction (option B), not a normal posed photo after the scare.

## Calls made by Claude (the user did not object)

- Layout: 5 spots — star, hat, tree, gift, snowman (last). Emoji 😱, title "Surprise!", a frosty palette,
  reusing an existing frame painter.
- **The snowman's spot stays locked until the other four are filled.** Today items can be placed in any
  order; without the lock, a snowman made first would fire the scare early. A snowman offered too early
  tumbles off like a wrong item, with a toast ("The snowman's saving himself for last…").
- Timing (all in `config.js`): still beat ≈ 0.6 s, lunge ≈ 0.5 s, photo ≈ 0.4 s after the lunge peaks
  (a startled face needs that long to show), then the snowman returns.
- Retake replays the scare.
- No camera or "hide me" on: the scare and photo still happen over the night backdrop.
- Sound: a new `roar` recipe in `Sfx.js` (synth growl); the screen shake is a CSS class on the stage.

## Approaches considered

1. **Template data + a new CardMode phase (chosen).** The template gains `finale: 'scare'` and the
   snowman spot is marked last-only. `CardSession` refuses a last-only spot until the others are full.
   `CardMode` gets a `scaring` phase that replaces `celebrating` + `countdown` on a scare card, fires
   scare hooks and calls `onCapture` itself at the peak. The 3D lunge is a new motion in
   `items/motions.js`, triggered from `createCardHooks`. Keeps decisions pure and tested, and fits the
   open/closed recipe (new layout = data).
2. **A separate `SurpriseCard` class.** Duplicates most of `CardMode` (phases, retake, hide-me); two
   machines to keep in step. Rejected.
3. **Timers inside the hooks.** Fastest to hack, but puts decision logic in `app/` with no tests and
   breaks the pure `card/` rule. Rejected.

## Constraints (from AGENTS.md)

- `card/` stays pure (config, utils, itself). Timings in `config.js`. Files ≤ 200 lines.
- New pure logic gets tests first; `templates.test.js` keeps checking spots are on the card and out of
  the face zone.
- `createFrameLoop` order unchanged: capture still happens in `cardFlow.afterRender` right after render.
- e2e: the card journey reads layout ids and the hint; a new layout may need the smoke test updated.
- Legend in `index.html` / AGENTS.md updated if keys or structure change.

## Left to the builder

- Exact angry-face geometry and the lunge path (which side, how large), as long as the face zone
  stays clear in the exported PNG.
- Frame painter choice and palette values.
- Exact toast wording (in `app/messages.js`).
