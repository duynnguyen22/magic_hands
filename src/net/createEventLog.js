import { ANALYTICS } from '../config.js';

/**
 * Sends one funnel event; resolves once sent or dropped, never rejects.
 * @typedef {(name: string, props?: Record<string, unknown>) => Promise<void>} TrackEvent
 * @typedef {{ track: TrackEvent, once: TrackEvent }} EventLog
 */

/**
 * The product test's event log: each event becomes a row in the Supabase `events` table, which the
 * page may only insert into. Without a project url or key it sends nothing, so local dev and forks
 * run with no backend. A lost event must never reach the player, so failed sends are dropped.
 * @param {{ url?: string, key?: string, session: string, baseProps?: Record<string, unknown>,
 *   fetch: typeof globalThis.fetch }} opts  `session`: a random id per page load, to follow one visit
 *   through the funnel (no cookies, nothing stored); `baseProps`: sent with every event
 * @returns {EventLog}
 */
export function createEventLog({ url, key, session, baseProps = {}, fetch }) {
  const endpoint = url && key ? `${url.replace(/\/+$/, '')}${ANALYTICS.EVENTS_PATH}` : null;
  const headers = { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
  const sentOnce = new Set();

  /** @type {TrackEvent} */
  function track(name, props = {}) {
    checkName(name);
    if (!endpoint) return Promise.resolve();
    const body = JSON.stringify({ name, props: { ...baseProps, ...props, session } });
    return Promise.resolve()
      .then(() => fetch(endpoint, { method: 'POST', headers, body }))
      // Dropped on purpose: offline, blocked by an extension or a Supabase hiccup, the game goes on.
      .then(() => undefined, () => undefined);
  }

  /** @type {TrackEvent} Only the first call per name on this page sends. */
  function once(name, props) {
    if (sentOnce.has(name)) return Promise.resolve();
    sentOnce.add(name);
    return track(name, props);
  }

  return { track, once };
}

/** Event names are code constants (config EVENTS); a bad one is a programmer error. */
function checkName(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > ANALYTICS.NAME_MAX_CHARS) {
    throw new Error(`Bad event name: ${JSON.stringify(name)}`);
  }
}
