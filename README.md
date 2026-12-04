# 🎄 Magic Hands

Wave at your webcam, and Christmas happens.

Hold up a hand gesture and a 3D tree, snowman or gift flies into its place in a
snowy front yard: a glowing ring shows which piece is wanted next, the star
lands on the tree, the Santa hat on the snowman, and when the last gift is down
the yard celebrates. Make a heart with both hands and the screen fills with
hearts. Wipe the air like a frosty window and a blizzard blows in. Give it a
thumbs down and everything melts, so you can build it again. 🫠

## Try it

```bash
npm install
npm run dev
```

Open http://localhost:5173, click **Start the magic** and allow the camera.

## Moves

| Do this | Get this |
|---|---|
| ✋ Open palm | 🎄 Christmas tree with twinkling lights |
| ✊ Fist | ⛄ Snowman with googly eyes, waving |
| ✌️ Victory | 🍬 Candy cane |
| 👍 Thumb up | 🎁 Gift with an elf peeking out |
| ☝️ Point up | ⭐ Floating star |
| 🤟 Love you | 🎅 Santa hat |
| 🫶 Hand heart | 💖 A shower of hearts |
| 👋 Wipe a palm side to side | ❄️ Blizzard |
| 👎 Thumb down | 🫠 Melt everything |

Each piece has its own spot (two candy canes, two gifts); a piece with no spot left tumbles off.

**Wiping:** sweep an open palm left, right, left, quickly, like clearing a frosty window.
Each sweep should cross about an eighth of the camera view. A palm held still makes a
tree instead, and a new blizzard can start every 6 seconds.

No camera? Press `1`–`7`, `0` to melt, `B` for a blizzard, `M` to mute, `C` for a card.

## 🎴 Card Mode

Press **Make a card** (or `C`), pick a style, and fill the glowing spots with gestures.
Card full? Confetti, "Smile! 3‑2‑1", snap: you get a 1080×1350 Christmas card with you in it.
Add your name, then Download. Camera shy? `H` hides you behind the snowy night.
The photo never leaves your device.

## 🎯 Challenge a friend

Finish a Gesture Rush round and press **Challenge a friend**: the link copies to your clipboard.
Whoever opens it plays the same targets and sees whether they beat your score. Magic Hands is made
for laptops and desktops; open a challenge on a phone and it offers to send the link to your computer.

## Made with

[three.js](https://threejs.org) for the 3D scene,
[MediaPipe Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer)
for hand tracking, and [Vite](https://vite.dev). Hand tracking runs entirely in
your browser; the camera feed never leaves your machine.

## Hacking on it

`npm run check` runs the tests and the build. Want to add a reindeer? 🦌
[AGENTS.md](AGENTS.md) explains the structure, the rules and step-by-step recipes.
