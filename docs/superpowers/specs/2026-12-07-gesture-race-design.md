# 🤝 Gesture Race (2 players) — design

## Intent

Two people sit side by side in front of one laptop camera and compete with gestures. The screen is
split down the middle: the left half is the left player's, the right half the right player's. One
target shows at a time; the first player to make its gesture takes the point. 60 seconds, most
points wins. Success: two friends can start a race from the start screen with no explanation and
immediately know whose half is whose and who is winning.

Why now: Magic Hands is a party toy. Playing *against* the person beside you is the natural next
step after solo Gesture Rush, and it needs no server.

## Decided with you

| Topic | Decision |
|---|---|
| Players | Exactly 2, both in the same camera, split 50/50 by position on screen |
| Hand ownership | A hand belongs to the half of the camera its wrist is in (the mirrored view the players see) |
| Challenge | **Gesture Race**: one shared target; first correct gesture wins the point; new target |
| Round | 60 s, 3-2-1 countdown, no practice |
| Scoring | 1 point per target won; a bonus target (🫶 / 👋) is worth 3 |
| Timeouts | A target nobody makes in time rolls over to a new one; no penalty |
| Wrong gesture | That player's target card shakes and boops; no penalty, the target stays |
| End | Results: both scores, "Left wins 🏆" / "Right wins 🏆" / "It's a tie 🤝", Play again / Back |
| View | Full-screen camera behind the halves (like Card Mode), a centre divider, a mirrored board per half |
| Start | `V` key, a "👥 Play together" button on the start screen and in the HUD; `Esc` leaves |
| Keyboard | Keyboard plays as the left player; Shift + key as the right (so smoke tests cover the mode) |
| Leaderboard | None: race rounds never post, no challenge links |

## Non-goals

Online play, more than two players, per-player names, the other challenge ideas (Mirror Rush,
Simon Says chain, co-op heart). The design leaves room for them (a `RaceGame` rule table and a
player index on Actions) but builds none.

## Anti-goals

- A hand that drifts over the centre line must not score for the other player on a single frame:
  ownership is decided per frame by the wrist, and that is accepted; what must not happen is one
  player's held pose being read as a *new* gesture by the other half (hold timing lives per half).
- The solo game, the card and the yard must behave exactly as before. `RushGame`, the leaderboard
  and challenge links are untouched.

## Constraints

- AGENTS.md rules: files ≤ 200 lines, pure game logic in `game/` with tests, numbers in `config.js`,
  user text in `app/messages.js`, one composition root.
- The hand model tracks 2 hands today (`MEDIAPIPE.NUM_HANDS`). The race needs 4, set only while it
  is on (MediaPipe's `setOptions({ numHands })`), since 4 costs frame rate and the quality governor
  already lowers detail on slow laptops.
- NormPoints are camera space, not mirrored: screen-left is camera `x ≥ 0.5`.

## Approaches

**Telling the players' hands apart**
1. **Two interpreters, one per half (chosen).** A pure `splitByPlayer(frame)` in `gestures/` turns
   one `HandFrame` into two (left half, right half) keyed by handedness *within* the half, and each
   half feeds its own `GestureInterpreter`. Hold/repeat timing, wipes and the hand heart work per
   player with no change to the interpreter. Actions from interpreter *i* get `player: i`.
2. One interpreter, player read from the action's `at.x`. Rejected: hand ids collide (two "Right"
   hands swap identity between frames and break hold timing) and a heart could pair the two
   players' hands.

**The race**
1. **New `RaceGame` phase machine in `game/` (chosen).** off → countdown → playing → results.
   Reuses `pickTarget` / `matchesTarget`; `offerAction(action)` reads `action.player`. Own hooks
   (`createRaceHooks`), own HUD (`RaceHud`) and results (`RaceResults`), own `RACE` rules.
2. Extend `RushGame` with a player count. Rejected: it sits at the 200-line cap and its seed,
   streak, practice and leaderboard contracts assume one player.

## How it works

```
camera → HandTracker (4 hands) → HandFrame
       → splitByPlayer → [leftFrame, rightFrame]
       → interpreters[0].update / interpreters[1].update → actions tagged player 0 / 1
       → dispatch → race.offerAction(action)  (while race.isActive)
       → hooks (createRaceHooks): onHit → item pops at the hand, "+1" on that half, sound
                                  onWrong → that half's card shakes
                                  onTarget → both halves show the target
                                  onEnd → RaceResults
keyboard: 1–7, B → player 0; Shift + the same → player 1
```

`createActionHandler` routes spawn / hearts / blizzard to whichever game is on (`game` or `race`);
`melt` is ignored while either is on; `cardStart` / `gameStart` / `raceStart` refuse while another
mode is on; `leave` exits the race, then the game, then the card.

The screen while racing:

```
┌──────────────────┬──────────────────┐
│  Left  🏆 3      │       2  Right   │
│  🎯 Make a 🎁 👍 │  🎯 Make a 🎁 👍 │
│  ▓▓▓▓▓▓░░░░      │      ▓▓▓▓▓▓░░░░  │
│                  │                  │
│   (camera, full screen, mirrored)   │
└──────────────────┴──────────────────┘
                 ⏱ 0:42
```

The divider and the mirrored boards are DOM (`RaceHud`); the camera is the existing `#bg-video`
shown the way Card Mode shows it (`stage.setCoverSource(bgVideo)` so cursors and item pops land on
the hands the players see). The leader's score is highlighted.

## Left to the builder

Exact CSS, the HUD's animations (reuse the Rush target card's pop/shake), the cursor colours for
four hands (two per player), and the results' wording beyond the three lines above.
