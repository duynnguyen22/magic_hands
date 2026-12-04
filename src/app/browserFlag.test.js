import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserFlag } from './browserFlag.js';

const KEY = 'test.flag';

/** A Map-backed storage. */
function memory() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, v), map };
}

const throwing = () => { throw new Error('blocked'); };

describe('createBrowserFlag', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is not set until set() is called', () => {
    const flag = createBrowserFlag(KEY, { whenBlocked: true });
    expect(flag.isSet(memory())).toBe(false);
  });

  it('is set after set()', () => {
    const flag = createBrowserFlag(KEY, { whenBlocked: false });
    const storage = memory();
    flag.set(storage);
    expect(flag.isSet(storage)).toBe(true);
  });

  it('stores 1 under the given key', () => {
    const storage = memory();
    createBrowserFlag(KEY, { whenBlocked: false }).set(storage);
    expect([...storage.map]).toEqual([[KEY, '1']]);
  });

  it('treats any other stored value as not set', () => {
    const storage = memory();
    storage.setItem(KEY, 'yes');
    expect(createBrowserFlag(KEY, { whenBlocked: true }).isSet(storage)).toBe(false);
  });

  it.each([true, false])('answers whenBlocked (%s) when reading throws', (whenBlocked) => {
    const flag = createBrowserFlag(KEY, { whenBlocked });
    expect(flag.isSet({ getItem: throwing })).toBe(whenBlocked);
  });

  it('ignores a throwing setItem', () => {
    const flag = createBrowserFlag(KEY, { whenBlocked: true });
    expect(() => flag.set({ setItem: throwing })).not.toThrow();
  });

  it('defaults to globalThis.localStorage', () => {
    const storage = memory();
    vi.stubGlobal('localStorage', storage);
    const flag = createBrowserFlag(KEY, { whenBlocked: false });
    flag.set();
    expect(storage.map.get(KEY)).toBe('1');
    expect(flag.isSet()).toBe(true);
  });
});
