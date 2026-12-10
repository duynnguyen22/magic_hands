# Surprise! crack — design

Date: 2026-12-10 · Status: approved in conversation, ready for a plan
Extends: `2026-12-10-surprise-card-design.md`

## Intent

Make the Surprise! scare land harder: when the lunging snowman hits the card, the **border cracks** from
the impact point, a few chips fall off, and a glass-crack sound joins the roar. The crack **stays in the
photo**, so the keepsake tells the whole story at a glance: a shocked face, a huge angry snowman, and a
card it broke (the user's choice).

## Goals

- At the lunge's peak, cracks grow (about 0.15 s) from the point where the snowman's head meets the right
  border, about card point (0.97, 0.55). Roughly 7 jagged branches, a few forking, crossing the border and
  reaching a little way into the picture.
- A few border chips fall away live; in the photo their places show as dark gaps.
- A short glass-crack sound plays with the impact, on top of the roar and the shake.
- The exported photo (and every re-lettering after a name edit) shows the finished crack.
- Retake: the border is whole again until the next impact, which cracks it the same way.
- With `prefers-reduced-motion`, the finished crack appears at once and no chips fall.

## Non-goals

- No crack on Classic, Cozy or Party.
- No random crack per round: one fixed seed, so the screen, the photo and the tests agree.
- No 3D shards and no change to the snowman or its lunge.

## Anti-goals

- A crack that covers the player's face (it must stay outside `CARD.FACE_ZONE`).
- A crack on screen that is missing from, or different in, the photo.
- A crack that survives into a new card, a retake's still beat, or free play.

## Constraints

- AGENTS.md: `card/` stays pure (config, utils, itself; Canvas 2D allowed), files ≤ 200 lines, functions
  ≤ 40, tuning in `config.js`, failing test first for logic, JSDoc on exports.
- The live frame and the photo already share one painter (`card/paintCardFrame`), and the photo is
  re-lettered with `frameCard` on name edits.
- Visual work (crack line style, chips, the sound) goes through the user's `agy` CLI; logic and reviews
  stay on Claude subagents.

## Approaches

- **A. Paint the crack with the shared frame painter (chosen).** A pure, seeded crack pattern in card
  space; the painter draws it at any growth fraction. The overlay animates it; the photo paints it whole.
  One drawing, so screen and photo match.
- **B. A crack image / CSS overlay on the card window.** Never reaches the photo, and every crack looks
  the same. Ruled out by the user's choice to keep the crack in the photo.
- **C. 3D shards in the three.js scene.** The border is not in the 3D scene, so the cracks would not sit
  on it.

## Decided

- Crack in the photo: yes (user).
- Where and when: the impact point on the right border, at the lunge's peak (`lungeAt + LUNGE_S`), so it
  is already there when the photo is taken `REACT_S` later.
- `CardMode` fires a new `onCrack({ spot })` hook once per scare; exit / new card before the impact
  cancel it; a retake fires it again.

## Left to the builder

- The exact look of the crack lines (dark core + light edge is the starting point), the chips and the
  sound, within the numbers in `CARD.SCARE.CRACK`.
