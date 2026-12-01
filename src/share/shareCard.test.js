import { describe, it, expect, vi } from 'vitest';
import { shareCard } from './shareCard.js';
import { CARD } from '../config.js';

const blob = new Blob(['png'], { type: 'image/png' });

describe('shareCard', () => {
  it('shares the file when the browser can', async () => {
    const nav = { canShare: () => true, share: vi.fn().mockResolvedValue() };
    const download = vi.fn();
    expect(await shareCard(blob, { filename: 'card.png', nav, download })).toBe('shared');
    const arg = nav.share.mock.calls[0][0];
    expect(arg.files[0].name).toBe('card.png');
    expect(arg.text).toBe(CARD.CAPTION);
    expect(download).not.toHaveBeenCalled();
  });
  it('cancelled share stays cancelled (no download)', async () => {
    const nav = { canShare: () => true, share: () => Promise.reject(new DOMException('x', 'AbortError')) };
    const download = vi.fn();
    expect(await shareCard(blob, { filename: 'card.png', nav, download })).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });
  it('other share errors fall back to download', async () => {
    const nav = { canShare: () => true, share: () => Promise.reject(new Error('boom')) };
    const download = vi.fn();
    expect(await shareCard(blob, { filename: 'card.png', nav, download })).toBe('downloadedNoCaption');
    expect(download).toHaveBeenCalledWith(blob, 'card.png');
  });
  it('falls back to download + caption copy', async () => {
    const nav = { clipboard: { writeText: vi.fn().mockResolvedValue() } };
    const download = vi.fn();
    expect(await shareCard(blob, { filename: 'card.png', nav, download })).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(blob, 'card.png');
    expect(nav.clipboard.writeText).toHaveBeenCalledWith(CARD.CAPTION);
  });
  it('still downloads when the clipboard refuses, but says the caption was not copied', async () => {
    const nav = { clipboard: { writeText: () => Promise.reject(new Error('denied')) } };
    const download = vi.fn();
    expect(await shareCard(blob, { filename: 'c.png', nav, download })).toBe('downloadedNoCaption');
    expect(download).toHaveBeenCalledWith(blob, 'c.png');
  });
  it('says the caption was not copied when there is no clipboard API', async () => {
    expect(await shareCard(blob, { filename: 'c.png', nav: {}, download: () => {} })).toBe('downloadedNoCaption');
  });
});
