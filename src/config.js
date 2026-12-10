/**
 * Every tuning knob in one place. Modules read these as defaults and accept
 * overrides through their constructors, so tests can pass their own values.
 */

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

/** Spawned 3D items. */
export const ITEMS = Object.freeze({
  SCALE: 1.7,       // global size multiplier
  MAX: 30,          // oldest item melts when this many are alive
  LIFETIME_S: 30,   // items melt away by themselves after this long
  GRAVITY: 18,
  POP_S: 0.7,       // pop-in animation length
  MELT_RATE: 0.7,   // melt progress per second (1 = gone)
});

/** 🏡 Free play: the fixed yard scene the gestures build. Spots live in decor/decorLayout.js. */
export const DECOR = Object.freeze({
  REPLACE_GRACE_S: 2,   // a kind placed less than this ago isn't scolded when offered again (held pose)
  CONFETTI_BURSTS: 5,   // sparkle bursts across the top when the yard is complete …
  CONFETTI_Y: 0.16,     // … at this screen height (0 = top)
  DESIGN_ASPECT: 1.6,   // the layout is tuned for this view aspect (w/h) …
  MIN_FIT: 0.55,        // … narrower windows shrink the pieces, down to this factor
});

/** Falling snow and blizzards. */
export const WEATHER = Object.freeze({
  SNOWFLAKES: 1800,
  BLIZZARD_MS: 4500,
  BLIZZARD_BOOST: 6, // snow speed multiplier during a blizzard
});

/** 🌌 Free play's magic night backdrop. The moving layer runs only in free play (app/ambientMode). */
export const BACKDROP = Object.freeze({
  STARS: 500,
  TWINKLE_SPEED: 1.6,     // rad/s of each twinkling point's brightness wave
  TWINKLE_MIN: 0.35,      // dimmest a twinkling point gets (0..1)
  AURORA_OPACITY: 0.65,
  AURORA_SPEED: 0.06,     // how fast the aurora curtains drift sideways
  SHOOTING_MIN_S: 8,      // quiet time between shooting stars: at least …
  SHOOTING_MAX_S: 15,     // … and at most this long
  SHOOTING_S: 0.9,        // one streak's flight time
  SMOKE_PUFFS: 6,         // chimney smoke sprites, recycled
  SMOKE_RISE: 0.5,        // world units/s
  SMOKE_LIFE_S: 4,        // a puff fades out over this long, then starts again at the chimney
  FAIRY_LIGHTS: 120,      // lights spread over the lit pines
  LIT_PINES: 5,           // pines nearest the cabin that wear fairy lights
  PINES: 40,              // pines on the hills (one instanced mesh)
  HILL_LAYERS: 3,
  HILL_WIDTH: 90,         // world units; wider than the widest view at the hills' depth
  TIME_WRAP_S: 3600,      // shader clock wraps here so float precision never jitters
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

/**
 * Quality steps for slow laptops (integrated GPUs): when the frame rate stays low, step down one
 * level, never back up (app/QualityGovernor). Level 0 is the full look.
 */
export const QUALITY = Object.freeze({
  MIN_FPS: 24,           // slower than this …
  SLOW_HOLD_S: 3,        // … for this long → one level down
  EMA_WEIGHT: 0.1,       // how fast the smoothed frame time follows each new frame (0..1)
  MAX_SAMPLE_S: 0.25,    // longer frames are stalls (model load, tab switch), not slowness: ignored
  LEVELS: Object.freeze([
    Object.freeze({ PIXEL_RATIO: 2, SNOW: 1, DETECT_EVERY: 1 }),
    Object.freeze({ PIXEL_RATIO: 1.25, SNOW: 0.6, DETECT_EVERY: 1 }),
    Object.freeze({ PIXEL_RATIO: 1, SNOW: 0.35, DETECT_EVERY: 2 }), // hand detection every other frame
  ]),
});

/** Longest frame step the simulation accepts (s), so a stalled tab doesn't teleport things. */
export const MAX_FRAME_DT = 0.05;

/** Card Mode: the shareable 4:5 Christmas card. */
export const CARD = Object.freeze({
  WIDTH: 1080,         // exported image width (px)
  HEIGHT: 1350,        // exported image height (px)
  ASPECT: 0.8,         // WIDTH / HEIGHT
  FLY_S: 0.6,          // seconds items fly into the card frame
  REPLACE_GRACE_S: 2,  // a kind placed less than this ago isn't scolded when offered again (held pose)
  CELEBRATE_S: 1.5,    // confetti + title time once the card is full, before the countdown
  TITLE_DROP_S: 0.5,   // the live title's drop-in animation (must fit inside CELEBRATE_S)
  COUNTDOWN_FROM: 3,   // countdown start number
  STEP_S: 1,           // seconds per countdown number
  // Card-space rectangle (0..1) where the face should sit
  FACE_ZONE: Object.freeze({ x0: 0.28, x1: 0.72, y0: 0.12, y1: 0.68 }),
  // Surprise! finale: the last snowman creeps in, then lunges at the camera (seconds unless noted)
  SCARE: Object.freeze({
    STILL_S: 0.6,      // the calm pause before the snowman moves
    LUNGE_S: 0.5,      // how long the snowman takes to lunge to PEAK_POINT
    REACT_S: 0.4,      // the player's reaction beat: the photo is taken this long into the peak
    HOLD_S: 1.0,       // how long the snowman stays at its peak
    RETURN_S: 0.5,     // the snowman slides back to its spot
    PEAK_SCALE: 2.6,   // multiplies the placed size at the peak (x times bigger)
    // Card-space point the snowman's base lunges to: below the card's bottom edge and to the right,
    // so its big face sits on the right side and its body stays clear of CARD.FACE_ZONE
    PEAK_POINT: Object.freeze({ x: 0.88, y: 1.12 }),
  }),
});

const MS_PER_S = 1000;

/** 🎯 Gesture Rush: make the shown gesture before its timer runs out. */
export const GAME = Object.freeze({
  ROUND_S: 60,              // length of a round
  COUNTDOWN_FROM: 3,        // 3-2-1 before the round
  STEP_S: 1,                // seconds per countdown number
  ITEMS: Object.freeze(['tree', 'snowman', 'gift', 'candy', 'star', 'hat']), // item targets
  PRACTICE_ITEMS: Object.freeze(['tree', 'snowman', 'gift']), // untimed targets before a browser's first round
  BONUS_KINDS: Object.freeze(['hearts', 'blizzard']), // bonus targets: hand heart, wipe
  BONUS_CHANCE: 0.15,       // chance a new target is a bonus
  BONUS_MIN_START_S: 5,     // no bonus in the first seconds of a round
  BONUS_GAP_S: 8,           // bonuses at least this far apart
  // no blizzard target until a wipe can fire again (any blizzard, even an ignored one, starts the cooldown)
  BLIZZARD_REST_S: GESTURE.BLIZZARD_COOLDOWN_MS / MS_PER_S,
  BONUS_FACTOR: 3,          // bonus targets score this many times more
  LIMIT_START_S: 3,         // time per target at streak 0
  LIMIT_STEP_S: 0.15,       // less time per streak step
  LIMIT_MIN_S: 1.2,         // never less than this
  BONUS_LIMIT_S: 4,         // bonus targets always get this long (harder to make)
  BASE_POINTS: 100,         // points per hit
  SPEED_POINTS: 100,        // extra points for an instant hit, scaled by time left
  // [streak reached, multiplier], highest first
  MULTIPLIERS: Object.freeze([Object.freeze([10, 4]), Object.freeze([6, 3]), Object.freeze([3, 2])]),
  HELD_GRACE_S: 1.5,        // a repeat of the item just hit is ignored this long (> GESTURE.REPEAT_MS)
  ITEM_LIFETIME_S: 2,       // 3D items from hits melt after this long
});

/** 🏁 Gesture Race: two players, one shared target, first correct gesture scores. Reuses Rush's targets. */
export const RACE = Object.freeze({
  PLAYERS: 2,
  ROUND_S: 60,              // length of a round
  COUNTDOWN_FROM: 3,        // 3-2-1 before the round
  STEP_S: 1,                // seconds per countdown number
  TARGET_LIMIT_S: 4,        // every target gets this long; nobody made it -> the next one
  POINTS: 1,                // per item target
  BONUS_POINTS: 3,          // per bonus target (hearts, blizzard)
  ITEMS: GAME.ITEMS,
  BONUS_KINDS: GAME.BONUS_KINDS,
  BONUS_CHANCE: GAME.BONUS_CHANCE,
  BONUS_MIN_START_S: GAME.BONUS_MIN_START_S,
  BONUS_GAP_S: GAME.BONUS_GAP_S,
  BLIZZARD_REST_S: GAME.BLIZZARD_REST_S,
  HELD_GRACE_S: GAME.HELD_GRACE_S,
  ITEM_LIFETIME_S: GAME.ITEM_LIFETIME_S,
});

/** 🏆 Gesture Rush leaderboard: Supabase RPCs from supabase/migrations/20261204000000_leaderboard.sql. */
export const LEADERBOARD = Object.freeze({
  SUBMIT_PATH: '/rest/v1/rpc/submit_score',
  TOP_PATH: '/rest/v1/rpc/top_scores',
  TOP_COUNT: 10,     // names shown on the results screen
  MAX_HITS: 120,     // a held gesture fires after ~0.35 s; one hit per 0.5 s for 60 s is beyond any hand
  TIMEOUT_MS: 8000,  // a request still unanswered by then gives up, so the results never say "Loading…" forever
});

/** Preset leaderboard names, "<Adjective> <Noun> <1..MAX_NUMBER>": no free text to moderate. */
export const PLAYER_NAMES = Object.freeze({
  ADJECTIVES: Object.freeze(['Jolly', 'Frosty', 'Merry', 'Snowy', 'Sparkly', 'Cosy',
    'Twinkly', 'Sleepy', 'Speedy', 'Giggly', 'Brave', 'Fuzzy']),
  NOUNS: Object.freeze(['Elf', 'Reindeer', 'Snowman', 'Penguin', 'Owl', 'Fox',
    'Gingerbread', 'Robin', 'Moose', 'Yeti', 'Otter', 'Pinecone']),
  MAX_NUMBER: 99,
});

export const CHALLENGE = Object.freeze({
  PARAM: 'c',               // query parameter: `<score>-<seed in base 36>`
  NAME_PARAM: 'n',          // query parameter: the challenger's name
  MAX_SCORE: 100_000,       // a link claiming more is tampered (a real round stays far below)
  NAME_MAX_CHARS: 24,       // longer names are cut
  LINK_PATH: '/c',          // shared links go here so chat crawlers get the preview page
});

/** Link preview (game/challengePreview): the card image size and the page title without a challenge. */
export const PREVIEW = Object.freeze({
  IMAGE_WIDTH: 1200,
  IMAGE_HEIGHT: 630,
  DEFAULT_TITLE: 'Magic Hands 🎄',
});

export const ANALYTICS = Object.freeze({
  EVENTS_PATH: '/rest/v1/events', // the Supabase REST endpoint of the events table
  NAME_MAX_CHARS: 40,             // the table's check on `name`
});

/**
 * The funnel the product test counts (docs/superpowers/plans/2026-12-03-product-test-launch.md):
 * page_opened → (phone_gated | camera_started) → first_gesture → rush_finished → challenge_sent → challenge_opened.
 */
export const EVENTS = Object.freeze({
  PAGE_OPENED: 'page_opened',
  PHONE_GATED: 'phone_gated',           // { challenged }
  GATE_LINK_SENT: 'gate_link_sent',     // { method: 'copy' | 'email' }
  CHALLENGE_OPENED: 'challenge_opened', // { score }
  CAMERA_STARTED: 'camera_started',     // camera on and hand model loaded
  CAMERA_FAILED: 'camera_failed',       // { reason: error name }
  KEYBOARD_ONLY: 'keyboard_only',
  FIRST_GESTURE: 'first_gesture',       // once per page
  RUSH_FINISHED: 'rush_finished',       // { score, hits }
  RACE_FINISHED: 'race_finished',       // { scores }
  CHALLENGE_SENT: 'challenge_sent',     // { copied }
  COACH_SHOWN: 'coach_shown',           // { hint: 'showHand' | 'tryGesture' | 'tooDark' }, once per hint
  PRACTICE_DONE: 'practice_done',       // { skipped }
  QUALITY_LOWERED: 'quality_lowered',   // { level, fps }
  RATING_GIVEN: 'rating_given',         // { value: 'good' | 'ok' | 'bad' }, once per browser
  JS_ERROR: 'js_error',                 // { kind: 'error' | 'rejection' | 'webglLost', message, source, line }
});

/** Page error reports (app/createErrorReport): enough to see breakage, never a flood. */
export const ERRORS = Object.freeze({
  MAX_PER_PAGE: 5,        // events sent per page load
  MESSAGE_MAX_CHARS: 160, // longer messages are cut
});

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
