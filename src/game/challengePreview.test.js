import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../app/messages.js';
import { ogCard, previewMeta, previewPage } from './challengePreview.js';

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
});

describe('previewPage', () => {
  const base = previewMeta(FRIEND, ORIGIN, MESSAGES);

  it('escapes every value', () => {
    const html = previewPage({ ...base, title: '"><script>alert(1)</script>' });
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
    expect(html).not.toContain('<script>alert');
  });

  it('carries og and twitter tags, a refresh and a visible link', () => {
    const html = previewPage(base);
    for (const tag of ['property="og:title"', 'property="og:description"', 'property="og:image"',
      'og:image:width" content="1200"', 'og:image:height" content="630"',
      `property="og:url" content="${base.url.replace(/&/g, '&amp;')}"`,
      'name="twitter:card" content="summary_large_image"']) {
      expect(html).toContain(tag);
    }
    const game = base.gameUrl.replace(/&/g, '&amp;');
    expect(html).toContain(`<meta http-equiv="refresh" content="0; url=${game}"`);
    expect(html).toContain(`<a href="${game}"`);
  });
});

describe('ogCard', () => {
  it('shows the name and score as text', () => {
    const strings = texts(ogCard(FRIEND, MESSAGES));
    expect(strings).toEqual(expect.arrayContaining(['Jolly Elf 42', '840', MESSAGES.previewCard.beat]));
  });

  it('is generic without a challenge', () => {
    const strings = texts(ogCard(null, MESSAGES));
    expect(strings).toContain(MESSAGES.previewCard.generic);
    expect(strings.some((s) => /^\d+$/.test(s))).toBe(false);
  });
});
