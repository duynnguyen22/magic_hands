import { readFileSync } from 'node:fs';
import satori from 'satori';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../app/messages.js';
import { homeShareTags, ogCard, previewMeta, previewPage } from './challengePreview.js';

const ORIGIN = 'https://magic.example';
const FRIEND = { score: 840, seed: 123, name: 'Jolly Elf 42' };

/** Every string child in a Satori tree. */
function texts(node) {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  return node?.props ? texts(node.props.children) : [];
}

describe('previewMeta', () => {
  it('gives title, links and image for a challenge', () => {
    const meta = previewMeta(FRIEND, ORIGIN, MESSAGES);
    expect(meta.title).toBe('Jolly Elf 42 scored 840 in Gesture Rush. Beat it!');
    expect(meta.url).toBe('https://magic.example/c?c=840-3f&n=Jolly+Elf+42');
    expect(meta.gameUrl).toBe('/?c=840-3f&n=Jolly+Elf+42');
    expect(meta.imageUrl).toBe('https://magic.example/api/og?c=840-3f&n=Jolly+Elf+42');
  });

  it('gives the default page when there is no challenge', () => {
    const meta = previewMeta(null, ORIGIN, MESSAGES);
    expect(meta.title).toBe('Magic Hands 🎄');
    expect(meta.gameUrl).toBe('/');
    expect(meta.imageUrl).toBe('https://magic.example/api/og');
  });

  it('points og:url at the /c page (which has a card image) when there is no challenge', () => {
    expect(previewMeta(null, ORIGIN, MESSAGES).url).toBe('https://magic.example/c');
  });

  it('names a nameless friend in the title', () => {
    const meta = previewMeta({ ...FRIEND, name: null }, ORIGIN, MESSAGES);
    expect(meta.title).toBe(`${MESSAGES.previewCard.friend} scored 840 in Gesture Rush. Beat it!`);
  });
});

describe('homeShareTags', () => {
  /** The value of one head tag, found by its property, name or rel. */
  const valueOf = (tags, key) => {
    const tag = tags.find(({ attrs }) => [attrs.property, attrs.name, attrs.rel].includes(key));
    return tag?.attrs.content ?? tag?.attrs.href;
  };

  it('gives the home page an absolute card image, url and canonical link', () => {
    const tags = homeShareTags(ORIGIN, MESSAGES);
    expect(valueOf(tags, 'og:image')).toBe('https://magic.example/api/og');
    expect(valueOf(tags, 'twitter:image')).toBe('https://magic.example/api/og');
    expect(valueOf(tags, 'og:url')).toBe('https://magic.example/');
    expect(valueOf(tags, 'canonical')).toBe('https://magic.example/');
  });

  it('states the image size and alt text', () => {
    const tags = homeShareTags(ORIGIN, MESSAGES);
    expect(valueOf(tags, 'og:image:width')).toBe('1200');
    expect(valueOf(tags, 'og:image:height')).toBe('630');
    expect(valueOf(tags, 'og:image:alt')).toBe(MESSAGES.previewImageAlt);
  });

  it('gives no tags without an origin (local and CI builds)', () => {
    expect(homeShareTags(undefined, MESSAGES)).toEqual([]);
  });
});

describe('previewPage', () => {
  const base = previewMeta(FRIEND, ORIGIN, MESSAGES);

  it('escapes every value', () => {
    const html = previewPage({ ...base, title: '"><script>alert(1)</script>' });
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
    expect(html).not.toContain('<script>alert');
  });

  it('carries og and twitter tags, a script redirect and a visible link', () => {
    const html = previewPage(base);
    for (const tag of ['property="og:title"', 'property="og:description"', 'property="og:image"',
      'og:image:width" content="1200"', 'og:image:height" content="630"',
      `property="og:url" content="${base.url.replace(/&/g, '&amp;')}"`,
      'name="twitter:card" content="summary_large_image"']) {
      expect(html).toContain(tag);
    }
    const game = base.gameUrl.replace(/&/g, '&amp;');
    expect(html).toContain('<script>location.replace("/?c=840-3f\\u0026n=Jolly+Elf+42")</script>');
    expect(html).toContain(`<a href="${game}"`);
  });

  it('has no meta refresh, which crawlers would follow off the card page', () => {
    expect(previewPage(base)).not.toContain('http-equiv');
  });

  it('sends no referrer, so the name in the /c address does not follow the player', () => {
    expect(previewPage(base)).toContain('<meta name="referrer" content="no-referrer">');
  });

  it('keeps a hostile game address inside the redirect script', () => {
    const html = previewPage({ ...base, gameUrl: '/?c=1</script><script>alert(1)//&x="' });
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('location.replace("/?c=1\\u003c/script\\u003e\\u003cscript\\u003ealert(1)//\\u0026x=\\"")');
  });
});

describe('ogCard', () => {
  it('shows the name and score as text', () => {
    const strings = texts(ogCard(FRIEND, MESSAGES));
    expect(strings).toEqual(expect.arrayContaining(['Jolly Elf 42', '840', MESSAGES.previewCard.beat]));
  });

  it('names a nameless friend with the copy it is given', () => {
    const copy = { previewCard: { ...MESSAGES.previewCard, friend: 'Someone' } };
    expect(texts(ogCard({ ...FRIEND, name: null }, copy))).toContain('Someone');
  });

  it('is generic without a challenge', () => {
    const strings = texts(ogCard(null, MESSAGES));
    expect(strings).toContain(MESSAGES.previewCard.generic);
    expect(strings.some((s) => /^\d+$/.test(s))).toBe(false);
  });
});

const CANVAS = { width: 1200, height: 630 };
/** The card's inner margin (CARD_PADDING_PX in challengePreview.js). */
const PADDING = 64;
const FONT = readFileSync(new URL('../../api/_fonts/Geist-Regular.ttf', import.meta.url));

/** Draws a card as SVG with real <text> boxes (embedFont: false), as api/og.js does for the PNG. */
async function textBoxes(challenge) {
  const svg = await satori(ogCard(challenge, MESSAGES), {
    ...CANVAS, embedFont: false, fonts: [{ name: 'Geist', data: FONT, weight: 400, style: 'normal' }],
  });
  return [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"[^>]*>([^<]*)<\/text>/g)]
    .map(([, x, y, w, text]) => ({ x: +x, y: +y, right: +x + +w, text }));
}

describe.each([['a challenge', FRIEND], ['no challenge', null]])('ogCard layout for %s', (_label, challenge) => {
  it('keeps every text inside the canvas padding (baseline and right edge)', async () => {
    const boxes = await textBoxes(challenge);
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(PADDING);
      expect(box.right).toBeLessThanOrEqual(CANVAS.width - PADDING);
      expect(box.y).toBeLessThanOrEqual(CANVAS.height - PADDING); // y is the text's baseline
    }
  });

  it('shows the whole footer line on the canvas', async () => {
    const boxes = await textBoxes(challenge);
    const footerWords = MESSAGES.previewCard.footer.split(' ');
    const last = boxes.filter((b) => b.text.trim()).slice(-footerWords.length).map((b) => b.text);
    expect(last).toEqual(footerWords);
  });
});

describe('ogCard generic headline', () => {
  it('wraps onto more than one line instead of running off the right edge', async () => {
    const generic = MESSAGES.previewCard.generic.split(' ');
    const boxes = (await textBoxes(null)).filter((b) => b.text.trim()).slice(0, generic.length);
    expect(boxes.map((b) => b.text)).toEqual(generic);
    expect(new Set(boxes.map((b) => b.y)).size).toBeGreaterThan(1);
  });
});
