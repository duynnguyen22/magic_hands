/** Tuning for Gesture Rush, Gesture Race, the leaderboard and challenge links. Re-exported by ../config.js: import from there. */
import { GESTURE } from './input.js';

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
  FINAL_S: 10,              // the clock pulses and ticks each second this close to the end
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
  FINAL_S: GAME.FINAL_S,
  DOUBLE_S: 15,             // the last seconds of normal time score double: the trailing player can still come back
  DOUBLE_FACTOR: 2,
  STREAK_AT: 3,             // every 3rd point in a row by the same player…
  STREAK_BONUS: 1,          // …earns this much extra
  SUDDEN_DEATH_MAX_S: 30,   // a tie at time goes to sudden death (next point wins); nobody scoring by then stays a tie
});

/**
 * 🏆 Gesture Rush leaderboard: Supabase RPCs from supabase/migrations/ (20261204000000_leaderboard.sql, and
 * 20261210000000_daily.sql for the Daily challenge board).
 */
export const LEADERBOARD = Object.freeze({
  SUBMIT_PATH: '/rest/v1/rpc/submit_score',
  TOP_PATH: '/rest/v1/rpc/top_scores',
  TOP_DAILY_PATH: '/rest/v1/rpc/top_daily_scores',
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

