import { describe, it, expect } from 'vitest';
import { GET, handleOg } from './og.js';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

async function drawn(url) {
  const res = await GET(new Request(url));
  const bytes = new Uint8Array(await res.arrayBuffer());
  return { res, head: Array.from(bytes.slice(0, 4)) };
}

describe('api/og', () => {
  it('draws a PNG for a challenge and for no challenge', async () => {
    for (const url of ['https://magic.example/api/og?c=840-3f&n=Jolly+Elf+42', 'https://magic.example/api/og']) {
      const { res, head } = await drawn(url);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/png');
      expect(head).toEqual(PNG_SIGNATURE);
    }
  });

  it('answers 500 with no-store when drawing fails', async () => {
    const res = await handleOg(new Request('https://magic.example/api/og?c=840-3f'), async () => { throw new Error('font'); });
    expect(res.status).toBe(500);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('ignores extra arguments such as a platform context', async () => {
    const res = await GET(new Request('https://magic.example/api/og'), { some: 'context' });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
  });
});
