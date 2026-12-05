import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { GET } from './c.js';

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
