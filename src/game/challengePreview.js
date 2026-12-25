import { CHALLENGE, PREVIEW } from '../config.js';
import { challengeQuery } from './challenge.js';

/** The five characters that can break out of HTML text or a quoted attribute. */
const HTML_ESCAPES = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' });
/** Inside a script, `<`, `>` and `&` as JSON escapes, so no `</script>` or `<!--` can end it early. */
const SCRIPT_ESCAPES = Object.freeze({ '<': '\\u003c', '>': '\\u003e', '&': '\\u0026' });

/** Where the card image is served. */
const IMAGE_PATH = '/api/og';
/** The night sky behind the card, top to bottom (the game's own colours). */
const SKY_TOP = '#0b1530';
const SKY_BOTTOM = '#1b2a5c';
const GOLD = '#ffd45a';
const WHITE = '#ffffff';
const MUTED = '#b9c4e8';
const CARD_PADDING_PX = 64;
const NAME_SIZE_PX = 72;
const SCORE_SIZE_PX = 220;
const LINE_SIZE_PX = 44;
const FOOTER_SIZE_PX = 34;

/**
 * What a link preview says and points at.
 * @typedef {{ title: string, description: string, imageUrl: string, url: string, gameUrl: string }} PreviewMeta
 */

/**
 * Title, description and links for a challenge (or the default page when null).
 * @param {import('./challenge.js').Challenge | null} challenge
 * @param {string} origin  e.g. `https://magic.example`
 * @param {{ previewTitle: (name: string | null, score: number) => string, previewDescription: string }} copy
 * @returns {PreviewMeta}
 */
export function previewMeta(challenge, origin, copy) {
  if (!challenge) {
    return {
      title: PREVIEW.DEFAULT_TITLE,
      description: copy.previewDescription,
      imageUrl: `${origin}${IMAGE_PATH}`,
      url: `${origin}${CHALLENGE.LINK_PATH}`, // `/` has a card image only in Vercel builds (homeShareTags)
      gameUrl: '/',
    };
  }
  const query = challengeQuery(challenge);
  return {
    title: copy.previewTitle(challenge.name, challenge.score),
    description: copy.previewDescription,
    imageUrl: `${origin}${IMAGE_PATH}?${query}`,
    url: `${origin}${CHALLENGE.LINK_PATH}?${query}`,
    gameUrl: `/?${query}`,
  };
}

/**
 * The share tags the static home page can't write itself, because they need an absolute URL: the card image
 * (the generic `/api/og` card), og:url and the canonical link. Shaped as Vite head tags; none without an origin.
 * @param {string | undefined} origin  e.g. `https://magic.example`; unknown in local and CI builds
 * @param {{ previewImageAlt: string }} copy
 * @returns {{ tag: string, attrs: Record<string, string> }[]}
 */
export function homeShareTags(origin, copy) {
  if (!origin) return [];
  const page = `${origin}/`;
  const image = `${origin}${IMAGE_PATH}`;
  const meta = (key, value, attr = 'property') => ({ tag: 'meta', attrs: { [attr]: key, content: String(value) } });
  return [
    { tag: 'link', attrs: { rel: 'canonical', href: page } },
    meta('og:url', page),
    meta('og:image', image),
    meta('og:image:width', PREVIEW.IMAGE_WIDTH),
    meta('og:image:height', PREVIEW.IMAGE_HEIGHT),
    meta('og:image:alt', copy.previewImageAlt),
    meta('twitter:image', image, 'name'),
  ];
}

/** Escapes text for HTML text and attribute values. */
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** A string as a JavaScript literal that is safe inside an inline `<script>`. */
function scriptString(text) {
  return JSON.stringify(String(text)).replace(/[<>&]/g, (ch) => SCRIPT_ESCAPES[ch]);
}

/**
 * The page a chat crawler reads (og and twitter tags); a person is sent on to the game.
 * The hop is a script, not a meta refresh: crawlers follow a refresh to the game page (generic tags)
 * but run no script. No referrer, so the name in this address never reaches the game page.
 * @param {PreviewMeta} meta
 * @returns {string}
 */
export function previewPage(meta) {
  const e = escapeHtml;
  const og = (name, value) => `<meta property="${name}" content="${e(value)}">`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<title>${e(meta.title)}</title>
<meta name="description" content="${e(meta.description)}">
${og('og:type', 'website')}
${og('og:title', meta.title)}
${og('og:description', meta.description)}
${og('og:image', meta.imageUrl)}
${og('og:image:width', PREVIEW.IMAGE_WIDTH)}
${og('og:image:height', PREVIEW.IMAGE_HEIGHT)}
${og('og:url', meta.url)}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(meta.title)}">
<meta name="twitter:description" content="${e(meta.description)}">
<meta name="twitter:image" content="${e(meta.imageUrl)}">
<script>location.replace(${scriptString(meta.gameUrl)})</script>
</head>
<body><a href="${e(meta.gameUrl)}">${e(meta.title)}</a></body>
</html>
`;
}

/** A Satori text node: a div with one string child. */
function line(text, style) {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children: text } };
}

/**
 * The 1200x630 card as a Satori element tree (plain objects, no emoji: they would be fetched at render time).
 * @param {import('./challenge.js').Challenge | null} challenge
 * @param {{ previewCard: { beat: string, footer: string, generic: string, friend: string } }} copy
 * @returns {object}
 */
export function ogCard(challenge, copy) {
  const { beat, footer, generic, friend } = copy.previewCard;
  const body = challenge
    ? [
      line(challenge.name ?? friend, { fontSize: NAME_SIZE_PX, color: WHITE }),
      line(String(challenge.score), { fontSize: SCORE_SIZE_PX, color: GOLD }),
      line(beat, { fontSize: LINE_SIZE_PX, color: WHITE }),
    ]
    : [line(generic, { fontSize: NAME_SIZE_PX, color: GOLD })];
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        boxSizing: 'border-box', width: PREVIEW.IMAGE_WIDTH, height: PREVIEW.IMAGE_HEIGHT, padding: CARD_PADDING_PX,
        backgroundImage: `linear-gradient(180deg, ${SKY_TOP}, ${SKY_BOTTOM})`,
      },
      children: [
        { type: 'div', props: { style: { display: 'flex', flexDirection: 'column' }, children: body } },
        line(footer, { fontSize: FOOTER_SIZE_PX, color: MUTED }),
      ],
    },
  };
}
