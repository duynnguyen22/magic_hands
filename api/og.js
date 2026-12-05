import { ImageResponse } from '@vercel/og';
import { readChallenge } from '../src/game/challenge.js';
import { ogCard } from '../src/game/challengePreview.js';
import { PREVIEW } from '../src/config.js';
import { MESSAGES } from '../src/app/messages.js';

/** The image depends only on the URL, so it can be cached for a year. */
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

/**
 * Vercel function behind `/api/og`: draws the 1200x630 PNG shown in a link preview.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function GET(request) {
  const challenge = readChallenge(new URL(request.url).search);
  return new ImageResponse(ogCard(challenge, MESSAGES), {
    width: PREVIEW.IMAGE_WIDTH,
    height: PREVIEW.IMAGE_HEIGHT,
    headers: { 'cache-control': CACHE_CONTROL },
  });
}
