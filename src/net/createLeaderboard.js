import { LEADERBOARD } from '../config.js';

/**
 * @typedef {{ name: string, score: number }} LeaderboardEntry
 * @typedef {{ rank: number, total: number }} SubmitResult  `rank`: 1 is best; `total`: scores in this env
 * @typedef {{
 *   isEnabled: boolean,
 *   submit: (round: { name: string, score: number, hits: number }) => Promise<SubmitResult | null>,
 *   top: () => Promise<LeaderboardEntry[] | null>,
 * }} Leaderboard
 */

/**
 * The Gesture Rush leaderboard: two Supabase RPCs (`submit_score`, `top_scores`). Without a project url
 * or key it does nothing, so local dev and forks run with no backend. Every call resolves `null` when
 * the board can't answer (disabled, offline, a bad response): the results screen then just shows
 * "Leaderboard unavailable" and the game goes on, so nothing here ever rejects.
 * @param {{ url?: string, key?: string, env?: string, fetch: typeof globalThis.fetch }} opts
 * @returns {Leaderboard}
 */
export function createLeaderboard({ url, key, env, fetch }) {
  const isEnabled = Boolean(url && key);
  const base = isEnabled ? url.replace(/\/+$/, '') : '';
  const headers = { apikey: key, 'Content-Type': 'application/json' };

  /** POSTs an RPC and returns `parse(json)`, or null on any failure. */
  function call(path, payload, parse) {
    if (!isEnabled) return Promise.resolve(null);
    return Promise.resolve()
      .then(() => fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(payload) }))
      .then((response) => (response.ok ? response.json() : null))
      .then((json) => (json == null ? null : parse(json)))
      // Dropped on purpose: offline, blocked by an extension or a Supabase hiccup, the game goes on.
      .catch(() => null);
  }

  return {
    isEnabled,
    submit: ({ name, score, hits }) => call(
      LEADERBOARD.SUBMIT_PATH,
      { p_name: name, p_score: score, p_hits: hits, p_env: env },
      parseSubmit,
    ),
    top: () => call(LEADERBOARD.TOP_PATH, { p_env: env, p_limit: LEADERBOARD.TOP_COUNT }, parseTop),
  };
}

/** `[{ player_rank, player_count }]` (numbers or numeric strings) → SubmitResult, else null. */
function parseSubmit(json) {
  const row = Array.isArray(json) ? json[0] : null;
  if (!isObject(row)) return null;
  const rank = Number(row.player_rank);
  const total = Number(row.player_count);
  return Number.isFinite(rank) && Number.isFinite(total) ? { rank, total } : null;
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
