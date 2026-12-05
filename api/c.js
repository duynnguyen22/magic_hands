import { readChallenge } from '../src/game/challenge.js';
import { previewMeta, previewPage } from '../src/game/challengePreview.js';
import { MESSAGES } from '../src/app/messages.js';

/** Headers for the preview page: the same link always says the same thing, so an hour is safe. */
const HEADERS = Object.freeze({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' });

/**
 * Vercel function behind `/c`: the page chat crawlers read (og tags) that sends people on to the game.
 * @param {Request} request
 * @returns {Response}
 */
export function GET(request) {
  const url = new URL(request.url);
  const meta = previewMeta(readChallenge(url.search), url.origin, MESSAGES);
  return new Response(previewPage(meta), { headers: HEADERS });
}
