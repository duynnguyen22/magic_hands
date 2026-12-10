/**
 * Every tuning knob in one place. Modules read these as defaults and accept
 * overrides through their constructors, so tests can pass their own values.
 */

export * from './config/input.js';
export * from './config/play.js';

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

/**
 * 📺 The laptop-only screen's attract loop (decor/AttractDemo): the yard builds itself behind the gate,
 * spot by spot in DECOR_SPOTS order, celebrates, melts and starts over. Seconds of game time.
 */
export const DEMO = Object.freeze({
  START_S: 1,          // quiet time before the first piece of each loop
  STEP_S: 1.5,         // between two pieces
  // between two pieces of the same kind (the two 🍬, the two 🎁): longer than DECOR.REPLACE_GRACE_S,
  // or DecorScene ignores the second one as a held pose
  REPEAT_GAP_S: DECOR.REPLACE_GRACE_S + 0.4,
  HOLD_S: 4,           // the finished yard (confetti, cheer, toast) stays this long, then it melts …
  REST_S: 2,           // … and the next loop starts this long after the melt (ITEMS.MELT_RATE needs ~1.4 s)
  FROM_Y: 0.95,        // pieces fly up from this camera-image height (NormPoint y), under their own spot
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

/**
 * 🔥 Gesture Rush flow state: the backdrop answers the streak multiplier (app/ambientMode). At x1 the sky stays calm
 * so targets read easily; each multiplier tier brings up the aurora and quickens the snow.
 */
export const FLOW = Object.freeze({
  AURORA_OPACITY: 0.8,    // aurora opacity at the top multiplier
  AURORA_SPEED_UP: 3,     // aurora and twinkle drift this many times faster at the top multiplier
  SNOW_SPEED_UP: 1.8,     // snow falls this many times faster at the top multiplier
  EASE: 2,                // how quickly the sky follows the level (per s)
  BREAK_MIN_STREAK: 3,    // losing a streak at least this long cuts the aurora and shakes the view
});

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
  // 🎞️ The Surprise! photobooth strip: the scare's 4 frames stacked, export px.
  STRIP: Object.freeze({ FRAME_WIDTH: 480, PAD: 36, GAP: 20, FOOTER: 150 }),
  SCARE: Object.freeze({
    STILL_S: 0.6,      // the calm pause before the snowman moves
    LUNGE_S: 0.5,      // how long the snowman takes to lunge to PEAK_POINT
    REACT_S: 0.4,      // the player's reaction beat: the photo is taken this long into the peak
    STRIP_LEAD_S: 0.25, // the photobooth strip's calm frame is taken this long before the lunge (its other frames:
                        // mid-lunge, the impact, and the reaction photo itself)
    HOLD_S: 1.0,       // how long the snowman stays at its peak
    RETURN_S: 0.5,     // the snowman slides back to its spot
    PEAK_SCALE: 2.6,   // multiplies the placed size at the peak (x times bigger)
    // Card-space point the snowman's base lunges to: below the card's bottom edge and to the right,
    // so its big face sits on the right side and its body stays clear of CARD.FACE_ZONE
    PEAK_POINT: Object.freeze({ x: 0.88, y: 1.12 }),
    // The border cracks from the impact point (card space; lengths are card-space units, seconds are s)
    CRACK: Object.freeze({
      SEED: 1225,                              // fixed seed: the same crack in the live view and in every photo
      ORIGIN: Object.freeze({ x: 0.97, y: 0.55 }), // impact point, on the right border
      BRANCHES: 7,                             // main cracks fanning out from the impact
      SEGMENTS: 4,                             // straight steps per main crack
      MAX_LEN: 0.26,                           // full length of a main crack
      JITTER: 0.35,                            // most a crack turns per step (radians)
      FORK_CHANCE: 0.4,                        // chance a main crack sprouts one shorter fork
      CHIPS: 4,                                // border flakes that fall off at the impact
      CHIP_SIZE: 0.03,                         // flake radius: centre to corner, card-space units
      GROW_S: 0.15,                            // how long the crack takes to spread
      CHIP_FALL_S: 0.6,                        // how long the flakes fall
    }),
  }),
});

export const ANALYTICS = Object.freeze({
  EVENTS_PATH: '/rest/v1/events', // the Supabase REST endpoint of the events table
  NAME_MAX_CHARS: 40,             // the table's check on `name`
});

/**
 * The funnel the product test counts (docs/superpowers/plans/2026-12-03-product-test-launch.md):
 * page_opened → (phone_gated → gate_link_sent | gate_try_anyway) | camera_started → first_gesture → rush_finished → challenge_sent → challenge_opened.
 */
export const EVENTS = Object.freeze({
  PAGE_OPENED: 'page_opened',
  PHONE_GATED: 'phone_gated',           // { challenged }
  GATE_LINK_SENT: 'gate_link_sent',     // { method: 'copy' | 'email' | 'share' }
  GATE_TRY_ANYWAY: 'gate_try_anyway',   // { challenged }: "Try anyway" on the laptop-only screen
  CHALLENGE_OPENED: 'challenge_opened', // { score }
  CAMERA_STARTED: 'camera_started',     // camera on and hand model loaded
  CAMERA_FAILED: 'camera_failed',       // { reason: error name }
  KEYBOARD_ONLY: 'keyboard_only',
  FIRST_GESTURE: 'first_gesture',       // once per page
  RUSH_FINISHED: 'rush_finished',       // { score, hits }
  RACE_FINISHED: 'race_finished',       // { scores }
  CHALLENGE_SENT: 'challenge_sent',     // { copied }
  TOUR_FINISHED: 'tour_finished',       // { step, completed }: the newbie tour closed (step reached, Done clicked)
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

