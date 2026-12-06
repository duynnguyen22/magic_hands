/**
 * Network stand-ins for the smoke tests. The e2e build points its Supabase URL at a host that doesn't
 * exist (playwright.config.js), and every request is answered or blocked here, so a test run never
 * writes to the real project, even on a laptop with a `.env.local`.
 */

/** The Supabase URL the e2e build is made with. */
export const FAKE_SUPABASE_URL = 'http://supabase.e2e.test';
/** A placeholder publishable key: the event log and leaderboard only run when one is set. */
export const FAKE_SUPABASE_KEY = 'e2e-publishable-key';

/** The event log's insert path and the leaderboard's RPCs (config.js ANALYTICS / LEADERBOARD). */
const EVENTS_PATH = '/rest/v1/events';
const RPC_PREFIX = '/rest/v1/rpc/';
/** Vercel serves its analytics scripts under this path; `vite preview` doesn't have them. */
const VERCEL_PATH = '/_vercel/';
/** index.html's web font: answered with an empty stylesheet so runs work offline (the fallback font shows). */
const FONT_CSS_ORIGIN = 'https://fonts.googleapis.com';

/** The page calls Supabase cross-origin, so every answer (and the preflight) needs CORS headers. */
const CORS = Object.freeze({
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
});

/**
 * @typedef {object} BackendLog
 * @property {Array<{ name: string, props: Record<string, unknown> }>} events  funnel events, in order
 * @property {string[]} rpcs  leaderboard RPC names that were called, e.g. 'top_scores'
 * @property {string[]} blocked  URLs of requests to any other host (each one also fails in the page)
 */

/**
 * Routes the page's requests: its own origin passes, Vercel's analytics scripts and the web font's
 * stylesheet get empty answers, Supabase is faked (events recorded, an empty leaderboard), and every
 * other host is blocked.
 * @param {import('@playwright/test').Page} page
 * @param {string} appOrigin  e.g. 'http://localhost:4173'
 * @returns {Promise<BackendLog>}
 */
export async function fakeBackend(page, appOrigin) {
  /** @type {BackendLog} */
  const log = { events: [], rpcs: [], blocked: [] };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === FAKE_SUPABASE_URL) return answerSupabase(route, url, log);
    if (url.origin === FONT_CSS_ORIGIN) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (url.origin !== appOrigin) {
      log.blocked.push(url.href);
      return route.abort('blockedbyclient');
    }
    if (url.pathname.startsWith(VERCEL_PATH)) return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    return route.continue();
  });
  return log;
}

/**
 * @param {import('@playwright/test').Route} route
 * @param {URL} url
 * @param {BackendLog} log
 */
function answerSupabase(route, url, log) {
  const request = route.request();
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  if (url.pathname === EVENTS_PATH) {
    log.events.push(request.postDataJSON());
    return route.fulfill({ status: 201, headers: CORS });
  }
  if (url.pathname.startsWith(RPC_PREFIX)) {
    log.rpcs.push(url.pathname.slice(RPC_PREFIX.length));
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '[]' });
  }
  return route.fulfill({ status: 404, headers: CORS });
}
