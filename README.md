# 🎄 Magic Hands

Wave at your webcam, and Christmas happens.

Hold up a hand gesture and a 3D tree, snowman or gift pops onto the screen,
bounces into the snow and waves back at you. Make a heart with both hands and
the screen fills with hearts. Give it a thumbs down and everything melts. 🫠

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
| ✌️ Victory | 🎁 Gift with an elf peeking out |
| 👍 Thumb up | 🍬 Candy cane that pogo-bounces |
| ☝️ Point up | ⭐ Floating star |
| 🤟 Love you | 🎅 Santa hat |
| 🫶 Hand heart | 💖 A shower of hearts |
| 🙌 Two palms | ❄️ Blizzard |
| 👎 Thumb down | 🫠 Melt everything |

Hold a gesture to keep the goodies coming. No camera? Press `1`–`7`,
`0` to melt, `B` for a blizzard, `M` to mute, `C` for a card.

## 🎴 Card Mode

Press **Make a card** (or `C`), pick a style, and fill the glowing spots with gestures.
Card full? Confetti, "Smile! 3‑2‑1", snap: you get a 1080×1350 Christmas card with you in it.
Add your name, then Share or Download. Camera shy? `H` hides you behind the snowy night.
The photo never leaves your device unless you share it.

## Made with

[three.js](https://threejs.org) for the 3D scene,
[MediaPipe Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer)
for hand tracking, and [Vite](https://vite.dev). Hand tracking runs entirely in
your browser; the camera feed never leaves your machine.

## Hacking on it

`npm run check` runs the tests and the build. Want to add a reindeer? 🦌
[AGENTS.md](AGENTS.md) explains the structure, the rules and step-by-step recipes.
