import { LEADERBOARD } from '../config.js';

/**
 * @typedef {{ name: string, score: number }} LeaderboardEntry
 * @typedef {{ rank: number, total: number, dayRank: number | null, dayTotal: number | null }} SubmitResult
 *   `rank`: 1 is best, by each name's best score; `total`: players (distinct names) in this env; `dayRank` /
 *   `dayTotal`: the same on the round's daily board (null for a round that was not a daily)
 * @typedef {{
 *   isEnabled: boolean,
 *   submit: (round: { name: string, score: number, hits: number, day?: string | null }) => Promise<SubmitResult | null>,
 *   top: () => Promise<LeaderboardEntry[] | null>,
 *   topDaily: (day: string) => Promise<LeaderboardEntry[] | null>,
 * }} Leaderboard
 */

/**
 * The Gesture Rush leaderboard: three Supabase RPCs (`submit_score`, `top_scores`, `top_daily_scores`; a round
 * submitted with its `day` also counts on that day's Daily challenge board). Without a project url
 * or key it does nothing, so local dev and forks run with no backend. Every call resolves `null` when
 * the board can't answer (disabled, offline, a bad response): the results screen then just shows
 * "Leaderboard unavailable" and the game goes on, so nothing here ever rejects. A request unanswered after
 * LEADERBOARD.TIMEOUT_MS is aborted and counts as a failure.
 * @param {{ url?: string, key?: string, env?: string, fetch: typeof globalThis.fetch,
 *   timeoutSignal?: (ms: number) => AbortSignal }} opts  `timeoutSignal`: a signal that aborts after ms
 *   (injectable for tests)
 * @returns {Leaderboard}
 */
export function createLeaderboard({ url, key, env, fetch, timeoutSignal = (ms) => AbortSignal.timeout(ms) }) {
  const isEnabled = Boolean(url && key);
  const base = isEnabled ? url.replace(/\/+$/, '') : '';
  const headers = { apikey: key, 'Content-Type': 'application/json' };

  /** POSTs an RPC and returns `parse(json)`, or null on any failure. */
  function call(path, payload, parse) {
    if (!isEnabled) return Promise.resolve(null);
    return Promise.resolve()
      .then(() => fetch(`${base}${path}`, {
        method: 'POST', headers, body: JSON.stringify(payload), signal: timeoutSignal(LEADERBOARD.TIMEOUT_MS),
      }))
      .then((response) => (response.ok ? response.json() : null))
      .then((json) => (json == null ? null : parse(json)))
      // Dropped on purpose: offline, timed out, blocked by an extension or a Supabase hiccup, the game goes on.
      .catch(() => null);
  }

  return {
    isEnabled,
    submit: ({ name, score, hits, day = null }) => call(
      LEADERBOARD.SUBMIT_PATH,
      // An ordinary round leaves p_day out, so it also works against a database without the daily migration.
      { p_name: name, p_score: score, p_hits: hits, p_env: env, ...(day ? { p_day: day } : {}) },
      parseSubmit,
    ),
    top: () => call(LEADERBOARD.TOP_PATH, { p_env: env, p_limit: LEADERBOARD.TOP_COUNT }, parseTop),
    topDaily: (day) => call(LEADERBOARD.TOP_DAILY_PATH, { p_env: env, p_day: day, p_limit: LEADERBOARD.TOP_COUNT }, parseTop),
  };
}

/**
 * `[{ player_rank, player_count, day_rank?, day_count? }]` (numbers or numeric strings) → SubmitResult, else null.
 * A missing or null day rank (an ordinary round, or a database before the daily migration) is null.
 */
function parseSubmit(json) {
  const row = Array.isArray(json) ? json[0] : null;
  if (!isObject(row)) return null;
  const rank = Number(row.player_rank);
  const total = Number(row.player_count);
  if (!Number.isFinite(rank) || !Number.isFinite(total)) return null;
  return { rank, total, dayRank: optionalNumber(row.day_rank), dayTotal: optionalNumber(row.day_count) };
}

/** A finite number, or null for null/undefined/garbage. */
function optionalNumber(value) {
  const n = value == null ? NaN : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** `[{ name, score }, ...]` → LeaderboardEntry[] (possibly empty), else null. */
function parseTop(json) {
  if (!Array.isArray(json)) return null;
  const entries = json.map((row) => (isObject(row) ? { name: String(row.name), score: Number(row.score) } : null));
  return entries.every((e) => e && Number.isFinite(e.score)) ? entries : null;
}

function isObject(value) {
  return typeof value === 'object' && value !== null;
}
