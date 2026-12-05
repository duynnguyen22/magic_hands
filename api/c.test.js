import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { GET } from './c.js';
import { PREVIEW } from '../src/config.js';

describe('api/c', () => {
  it('serves the preview page for a challenge', async () => {
    const res = GET(new Request('https://magic.example/c?c=840-3f&n=Jolly+Elf+42'));
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/html/);
    expect(body).toContain('Jolly Elf 42 scored 840');
    expect(body).toContain('https://magic.example/api/og?c=840-3f');
  });

  it('serves the default page for a broken link', async () => {
    const res = GET(new Request('https://magic.example/c?c=abc&n=<x>'));
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(body).toContain('Magic Hands');
    expect(body).not.toContain('<x>');
    expect(body).toContain('property="og:url" content="https://magic.example/c"');
  });

  it('points og:url at /c for a bare link', async () => {
    const body = await GET(new Request('https://magic.example/c')).text();
    expect(body).toContain('property="og:url" content="https://magic.example/c"');
  });

  it('escapes a hostile name and keeps og:url on the /c link', async () => {
    const res = GET(new Request('https://magic.example/c?c=840-3f&n=%22%3E%3Cmeta%20x%3D%3Cscript%3E'));
    const body = await res.text();
    expect(body.match(/<script/g)).toHaveLength(1); // only the page's own redirect
    expect(body).not.toContain('"><meta');
    expect(body).toMatch(/property="og:url" content="https:\/\/magic\.example\/c\?c=840-3f/);
  });

  it('gives the default title for a huge score', async () => {
    const res = GET(new Request('https://magic.example/c?c=99999999999999999999-zzzzzzzzzzzzz'));
    expect(await res.text()).toContain(`<title>${PREVIEW.DEFAULT_TITLE}</title>`);
  });

  it('caches for an hour', () => {
    const res = GET(new Request('https://magic.example/c?c=840-3f'));
    expect(res.headers.get('cache-control')).toContain('max-age=3600');
  });
});

describe('server entries', () => {
  it('server entries load in plain Node (outside Vite)', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const code = "await import('./api/c.js'); await import('./api/og.js')";
    expect(() => execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, stdio: 'pipe' })).not.toThrow();
  });
});
