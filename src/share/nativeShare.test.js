import { describe, it, expect, vi, afterEach } from 'vitest';
import { canShareNatively, shareNatively } from './nativeShare.js';

const DATA = { title: 'Magic Hands', text: 'Beat my score', url: 'https://example.test/c?c=1' };
const abortError = () => Object.assign(new Error('x'), { name: 'AbortError' });

afterEach(() => vi.restoreAllMocks());

describe('canShareNatively', () => {
  it('is false without a navigator or a share function', () => {
    expect(canShareNatively(undefined, DATA)).toBe(false);
    expect(canShareNatively({}, DATA)).toBe(false);
  });

  it('is true when share exists and there is no canShare', () => {
    expect(canShareNatively({ share: vi.fn() }, DATA)).toBe(true);
  });

  it('follows canShare(data) when it exists', () => {
    expect(canShareNatively({ share: vi.fn(), canShare: () => false }, DATA)).toBe(false);
    expect(canShareNatively({ share: vi.fn(), canShare: () => true }, DATA)).toBe(true);
  });
});

describe('shareNatively', () => {
  it('is unsupported without a share sheet and throws nothing', async () => {
    await expect(shareNatively(undefined, DATA)).resolves.toBe('unsupported');
    await expect(shareNatively({}, DATA)).resolves.toBe('unsupported');
  });

  it('is shared when share resolves, called with exactly the data', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    await expect(shareNatively({ share }, DATA)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(DATA);
  });

  it('is cancelled on AbortError and logs nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const share = vi.fn().mockRejectedValue(abortError());
    await expect(shareNatively({ share }, DATA)).resolves.toBe('cancelled');
    expect(warn).not.toHaveBeenCalled();
  });

  it('is failed on any other error and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const err = Object.assign(new Error('nope'), { name: 'NotAllowedError' });
    const share = vi.fn().mockRejectedValue(err);
    await expect(shareNatively({ share }, DATA)).resolves.toBe('failed');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
