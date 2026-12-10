/** Tuning for reading hands and the camera. Re-exported by ../config.js: import from there. */

/** Single-hand gesture timing. */
export const GESTURE = Object.freeze({
  HOLD_MS: 350,               // a gesture must be held this long before it fires
  REPEAT_MS: 1400,            // keep holding = keep firing at this pace
  MIN_SCORE: 0.6,             // below this confidence a gesture counts as "None"
  BLIZZARD_COOLDOWN_MS: 6000, // a wipe can't start another blizzard faster than this
});

/** One-hand wipe 👋 (open palm swept side to side) → blizzard. Distances are fractions of the image width. */
export const WIPE = Object.freeze({
  MIN_STROKE: 0.12,    // a sweep must cover at least this much; also the jitter allowance at the turns
  STROKE_GAP_MS: 500,  // each sweep must land within this long of the last, so a slow drift isn't a wipe
  STROKES: 3,          // left-right-left (or right-left-right)
});

/** Two-hand heart 🫶. Distances are in "hand sizes" (wrist → middle knuckle). */
export const HEART = Object.freeze({
  TOUCH: 1.1,       // how close the top fingertips / thumbs must be
  ABOVE: 0.05,      // how far the fingertips must sit above the thumbs
  APART: 0.45,      // how far apart the wrists must be
  HOLD_MS: 200,     // hold time before it fires
  GRACE_MS: 400,    // tracking may flicker this long without breaking the heart
  REPEAT_MS: 2200,  // keep holding = more hearts at this pace
});

/** MediaPipe gesture recognizer. */
export const MEDIAPIPE = Object.freeze({
  // Served from node_modules by the mediapipe-wasm plugin in vite.config.js.
  // `import.meta.env` is Vite's: server entries (api/) import this file outside Vite.
  WASM_URL: `${import.meta.env?.BASE_URL ?? '/'}mediapipe/wasm`,
  MODEL_URL:
    'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
  NUM_HANDS: 2,
  RACE_NUM_HANDS: 4, // two players, two hands each; costs frame rate, so only while a race is on
  MIN_CONFIDENCE: 0.4, // a bit below the 0.5 default so awkward poses stay tracked
});

/**
 * Camera request (an ideal, not a must: the browser may pick another size).
 * 1280×720 keeps the card photo sharp (the 1080×1350 export would upscale a 640×480
 * frame ~3.75×); MediaPipe downsamples internally. Nothing else assumes this size:
 * the overlay, crop and heart maths all read the video's actual videoWidth/Height.
 */
export const CAMERA = Object.freeze({ WIDTH: 1280, HEIGHT: 720 });

/** "Show me your hand" coaching until the first gesture fires (gestures/HandCoach). */
export const COACH = Object.freeze({
  NO_HAND_MS: 4000,      // no hand seen this long → "hold one hand up"
  NO_GESTURE_MS: 5000,   // a hand seen this long without a gesture → "hold a pose still"
  DARK_AFTER_MS: 2000,   // give the webcam's auto-exposure this long before calling the room dark
});

/** Room brightness from the camera (input/lightLevel), 0..255 luma. */
export const LIGHT = Object.freeze({
  SAMPLE_MS: 1000,       // read the camera's brightness this often
  SAMPLE_W: 32,          // into a canvas this small (enough for an average)
  SAMPLE_H: 18,
  DARK_BELOW: 50,        // darker than this → the low-light hint …
  LIGHT_ABOVE: 65,       // … which stays until it's brighter than this (no flicker at the edge)
});
