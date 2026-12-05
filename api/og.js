import { readFileSync } from 'node:fs';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readChallenge } from '../src/game/challenge.js';
import { ogCard } from '../src/game/challengePreview.js';
import { PREVIEW } from '../src/config.js';
import { MESSAGES } from '../src/app/messages.js';

/** The image depends only on the URL, so it can be cached for a year. */
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
/** Read once per function instance; vercel.json includes the folder in the deploy. */
const FONT = readFileSync(new URL('./_fonts/Geist-Regular.ttf', import.meta.url));

/**
 * Draws an element tree as a PNG.
 * @param {object} tree  Satori element tree
 * @param {{ width: number, height: number }} size
 * @param {Buffer} font  TTF bytes
 * @returns {Promise<Uint8Array>}
 */
export async function renderPng(tree, size, font) {
  const svg = await satori(tree, { ...size, fonts: [{ name: 'Geist', data: font, weight: 400, style: 'normal' }] });
  return new Resvg(svg, { fitTo: { mode: 'width', value: size.width } }).render().asPng();
}

/**
 * The og logic with the renderer passed in, so tests can make it fail.
 * @param {Request} request
 * @param {typeof renderPng} render
 * @returns {Promise<Response>}
 */
export async function handleOg(request, render) {
  const challenge = readChallenge(new URL(request.url).search);
  const size = { width: PREVIEW.IMAGE_WIDTH, height: PREVIEW.IMAGE_HEIGHT };
  try {
    const png = await render(ogCard(challenge, MESSAGES), size, FONT);
    return new Response(png, { headers: { 'content-type': 'image/png', 'cache-control': CACHE_CONTROL } });
  } catch (error) {
    // User-facing edge (rule 13): a failed render must not be cached for a year by a CDN or a chat app.
    // A plain 500 with no-store lets the next crawler try again; the error goes to Vercel's runtime logs.
    console.error('og render failed', error);
    return new Response('Could not draw the preview', { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}

/**
 * Vercel function behind `/api/og`: draws the 1200x630 PNG shown in a link preview.
 * Takes only the request: any extra argument Vercel passes is ignored.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export function GET(request) {
  return handleOg(request, renderPng);
}
