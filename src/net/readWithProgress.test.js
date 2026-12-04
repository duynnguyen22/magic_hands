import { describe, expect, it, vi } from 'vitest';
import { readWithProgress } from './readWithProgress.js';

/** A Response that streams `chunks` (arrays of bytes), with or without a Content-Length. */
function streamed(chunks, { withLength = true, status = 200 } = {}) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const body = new ReadableStream({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(new Uint8Array(c)));
      controller.close();
    },
  });
  return new Response(body, { status, headers: withLength ? { 'Content-Length': String(total) } : {} });
}

describe('readWithProgress', () => {
  it('returns every byte, in order', async () => {
    const bytes = await readWithProgress(streamed([[1, 2], [3], [4, 5, 6]]), () => {});
    expect([...bytes]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('reports the share downloaded after each chunk, ending at 1', async () => {
    const onProgress = vi.fn();
    await readWithProgress(streamed([[1, 2], [3, 4]]), onProgress);
    expect(onProgress.mock.calls.map(([ratio]) => ratio)).toEqual([0.5, 1]);
  });

  it('still returns the bytes when the size is unknown, without reporting progress', async () => {
    const onProgress = vi.fn();
    const bytes = await readWithProgress(streamed([[7, 8]], { withLength: false }), onProgress);
    expect([...bytes]).toEqual([7, 8]);
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('fails loudly on an HTTP error', async () => {
    await expect(readWithProgress(streamed([[1]], { status: 404 }), () => {})).rejects.toThrow(/404/);
  });
});
