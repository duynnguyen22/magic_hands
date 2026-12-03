# 🏡 Decor Scene (free play) — design

## Intent

Free play today drops an item wherever the hand is, at a random size, and lets it fall. The
screen fills with clutter. Instead, free play should build **one fixed Christmas yard scene**,
like an inflatable-decor front lawn: every gesture puts its item in that item's own place, and
once every place is filled the finished decor stands there. Reference: a yard with a snowman,
candy canes, a tree with a star on top and gifts at its foot.

Success: someone who walks up and makes the six gestures ends with the same tidy scene every
time, and can tell at a glance which gesture is wanted next.

## Decided with you

| Topic | Decision |
|---|---|
| Items | Existing catalog only: tree, star, snowman, Santa hat, gift, candy cane. No new 3D models. |
| Placement | Fixed spot per item kind (open palm always fills the tree spot). Any order. A hint marks the next empty spot. Same mechanic as Card Mode. |
| Santa hat | Sits on the snowman's head (stacked on its built-in black top hat, on purpose), so it can only land once the snowman is there. |
| Gestures | Swap two rows of `gestureMap.js` so each pose suits its item: ✌️ Victory → 🍬 candy canes (two hooked fingers), 👍 Thumb up → 🎁 gift. ✋ tree, ✊ snowman, ☝️ star, 🤟 hat stay. Keyboard keys `3`/`4` keep their items; legend, card and game hints read the map. |
| Completion | Confetti, chime and a toast; the scene stays. 👎 (thumb down / `0`) melts it and starts over. |
| Build approach | A: a pure decor domain reusing Card Mode's spot-filling machinery (see Approaches). |

## Goals / non-goals / anti-goals

- **Goals:** free play always ends in the same arranged scene; the next gesture is obvious;
  keyboard mode (`1–6`) builds it too; Card Mode and Gesture Rush behave exactly as before.
- **Non-goals:** new items or new gestures (two existing rows are swapped, see above), several
  scene layouts, a photo of the scene, saving it.
- **Anti-goals:** scolding a held pose as a "wrong" gesture; items drifting off their spots on
  resize; a scene that can get stuck (an item with no reachable spot).

## Approaches

1. **Scene layout on the card machinery (picked).** A new pure `src/decor/` domain: a data
   table of spots plus a small phase machine (`building` → `complete`). The free-play `spawn`
   Action detours into it exactly as Card Mode's does; its hooks reuse `items.place` (fly to a
   spot, pinned, never melts by lifetime) and `items.reject` (tumble off). Modes stay separate.
2. **A fourth card template without a photo.** Fast, but drags the countdown, capture and
   camera-cover logic into free play. Rejected.
3. **Keep random drops, snap on landing.** Smallest diff, but duplicates pile up and the first
   second of every spawn still looks random. Rejected.

## The scene (my calls, tunable in `decor/decorLayout.js` and `config.js` → `DECOR`)

Eight spots, screen left to right, mirroring the reference's composition. Spot = `{ id, item,
x, lift, size }`: `x` is screen-space 0..1 (as seen, not mirrored), `lift` is world units above
the snowy ground where the item's **base** lands, `size` multiplies `ITEMS.SCALE` like a card spot.

```
   ⭐ (on the tree tip)
 🎅                                  🎄
 ⛄        🍬   🍬                 🎁 🎁
──────────────────────────────────────────  snowy ground
 0.14     0.40 0.50                0.72 0.80 0.88   ← x, roughly
```

| id | item | where |
|---|---|---|
| snowman | snowman | left, on the ground |
| hat | hat | on the snowman's head (lift = snowman head height × its size), hint only after the snowman is placed |
| candy-l, candy-r | candy | centre pair, on the ground |
| tree | tree | right of centre, on the ground, the biggest piece |
| star | star | on the tree tip (lift = tree height × its size), hint only after the tree is placed |
| gift-l, gift-r | gift | at the tree's foot, slightly in front |

- Hint order (what the arrow asks for next): tree, star, snowman, hat, candy, candy, gift, gift.
  A spot that stacks on another (star, hat) is skipped as the hint while its base is empty, and
  an offer for it is **rejected** then (the item tumbles off, toast "Not yet, place the ⛄ first").
- Same kind again with no free spot: rejected (tumble + one of the existing `cardWrong` lines),
  except a held pose repeating within `DECOR.REPLACE_GRACE_S` (2 s, like `CARD.REPLACE_GRACE_S`),
  which is ignored silently.
- Items fly from the hand (or, on the keyboard, from the random point the key gives) to the spot in
  `CARD.FLY_S` (reused), land with the existing squash, then stay pinned. Sizes are fixed per spot
  (no random size), so the scene looks the same every time.
- Resize: spots are re-read every frame (`items.place` already takes a target function), so the
  scene follows the window like a card does.
- Completion: the last spot filled → `complete`: a row of confetti bursts across the top, the
  `cheer` sound, toast "Scene complete! 🎉". Every further spawn is rejected with the usual tumble.
- 👎 / `0`: melts everything (existing) **and** resets the scene to `building`; the hint returns.
- Blizzard, hearts and mute work as today. Thumb-down still works as today in Card Mode and the game.

## How it fits the code (for the builder)

- `src/decor/decorLayout.js`: the frozen spot table + `DECOR_HINT_ORDER`. Data only.
  `decorLayout.test.js`: every catalog kind that has a gesture has ≥ 1 spot, x within 0.05..0.95,
  stacked spots name their base, hint order lists every spot once.
- `src/decor/DecorScene.js`: pure phase machine. `offerItem(item, from)` → `'placed' | 'rejected'
  | 'ignored'`; `update(dt)` only advances the grace clock; `reset()`; getters `phase`, `nextSpot`,
  `filledIds`. Hooks: `onPlace({ spot, item, from })`, `onReject({ item, from, reason })`,
  `onComplete()`, `onReset()`. Its own small `DecorSession` (which spots are filled, next hint,
  "base must be filled first" for stacked spots): `card/CardSession` has no base rule and its hint
  follows template order, so it is not reused. `DecorScene.test.js` covers the rules above with
  injected timing.
- `src/scene/Stage.js`: `groundToWorld({ x, lift })` (screen x 0..1 + lift above `groundY` →
  world on z = 0). Stage owns all coordinate conversion; nothing else converts.
- `src/app/createDecorHooks.js`: onPlace → `items.place(item, from, () => stage.groundToWorld(spot),
  spot.size)` + sparkles + the item's note + `spawn` sound; onReject → `items.reject` + toast + `boop`;
  onComplete → confetti + `cheer` + toast; onReset → nothing visual (melt already has its toast).
- `src/app/createActionHandler.js`: free-play `spawn` → `decor.offerItem(item, stage.toWorld(at))`
  instead of `items.spawn`; free-play `melt` also calls `decor.reset()`. Starting a card or the
  game resets the decor (their hooks already melt the items); leaving either mode comes back to an
  empty scene with the hint showing. Tests in `createActionHandler.test.js` with a fake decor.
- Hint: extract the glow + emoji + key hint from `ui/CardOverlay` into `ui/SpotHint.js` and let
  both the card and the decor use it (the card overlay keeps its API). `createDecorFlow` (or a
  few lines in `main.js`'s loop, builder's call) mirrors `decor.nextSpot` into it each frame,
  with the keyboard key shown when there is no camera, like the card does.
- `config.js`: `DECOR = { REPLACE_GRACE_S: 2, CONFETTI_BURSTS: 5 }` (and any other tuning the
  builder needs). `app/messages.js`: `decorNotYet`, `decorDone`, `decorWelcome` ("Build the yard!
  Start with ✋ for the tree").
- `index.html` legend and AGENTS.md (structure, data flow, tests list) updated. README's free-play
  paragraph updated.

## Constraints

- All AGENTS.md rules: pure domain (no three.js/DOM in `decor/`), files ≤ 200 lines, tests
  beside pure modules, numbers in `config.js`, `npm run check` green.
- No new dependencies.

## Left to the builder

Exact spot numbers (tune by eye at a landscape and a portrait window), the lift values for the
star and hat (read the tree and snowman builders' heights), the hint widget's look, whether
`CardSession` moves or is imported sideways, and the confetti pattern.
