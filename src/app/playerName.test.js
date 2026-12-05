import { describe, it, expect } from 'vitest';
import { CHALLENGE, PLAYER_NAMES } from '../config.js';
import {
  randomName, isPresetName, loadPlayerName, savePlayerName, createPlayerNameStore,
} from './playerName.js';

const KEY = 'magicHands.playerName';

/** In-memory Storage stand-in. */
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

const throwing = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
};

describe('randomName', () => {
  it('gives a known name for a fixed rng', () => {
    expect(randomName(() => 0)).toBe('Jolly Elf 1');
  });

  it('only makes names isPresetName accepts', () => {
    for (const v of [0, 0.5, 0.999]) {
      expect(isPresetName(randomName(() => v))).toBe(true);
    }
  });

  it('keeps the number within MAX_NUMBER for rng values near 1', () => {
    expect(randomName(() => 0.9999999)).toMatch(/ 99$/);
  });

  it('never makes a name a challenge link would cut', () => {
    const longest = (words) => Math.max(...words.map((w) => w.length));
    const longestName = longest(PLAYER_NAMES.ADJECTIVES) + 1 + longest(PLAYER_NAMES.NOUNS) + 1
      + String(PLAYER_NAMES.MAX_NUMBER).length;
    expect(longestName).toBeLessThanOrEqual(CHALLENGE.NAME_MAX_CHARS);
  });
});

describe('isPresetName', () => {
  it('accepts a preset name', () => {
    expect(isPresetName('Jolly Elf 42')).toBe(true);
  });

  it.each([
    'Grumpy Elf 42', 'Jolly Dragon 42', 'Jolly Elf 0', 'Jolly Elf 100',
    'Jolly Elf 07', 'Jolly  Elf 42', ' Jolly Elf 42', 'Jolly Elf 42 ', 'Jolly Elf',
  ])('rejects %j', (name) => {
    expect(isPresetName(name)).toBe(false);
  });

  it('rejects non-strings', () => {
    for (const v of [null, undefined, 42, {}, ['Jolly Elf 1']]) expect(isPresetName(v)).toBe(false);
  });

  it('honours a smaller MAX_NUMBER', () => {
    const names = { ADJECTIVES: ['Jolly'], NOUNS: ['Elf'], MAX_NUMBER: 9 };
    expect(isPresetName('Jolly Elf 9', names)).toBe(true);
    expect(isPresetName('Jolly Elf 10', names)).toBe(false);
  });
});

describe('loadPlayerName', () => {
  it('keeps a valid stored name', () => {
    const storage = fakeStorage({ [KEY]: 'Frosty Owl 7' });
    expect(loadPlayerName(storage, () => 0)).toBe('Frosty Owl 7');
  });

  it('replaces junk and saves the replacement', () => {
    const storage = fakeStorage({ [KEY]: 'Mallory <script>' });
    expect(loadPlayerName(storage, () => 0)).toBe('Jolly Elf 1');
    expect(storage.data[KEY]).toBe('Jolly Elf 1');
  });

  it('makes and saves a name when none is stored', () => {
    const storage = fakeStorage();
    expect(loadPlayerName(storage, () => 0)).toBe('Jolly Elf 1');
    expect(storage.data[KEY]).toBe('Jolly Elf 1');
  });

  it('survives throwing storage with a fresh name', () => {
    expect(loadPlayerName(throwing, () => 0)).toBe('Jolly Elf 1');
  });
});

describe('savePlayerName', () => {
  it('stores the name', () => {
    const storage = fakeStorage();
    savePlayerName('Merry Fox 3', storage);
    expect(storage.data[KEY]).toBe('Merry Fox 3');
  });

  it('ignores throwing storage', () => {
    expect(() => savePlayerName('Merry Fox 3', throwing)).not.toThrow();
  });
});

describe('createPlayerNameStore', () => {
  it('starts with the stored name', () => {
    const store = createPlayerNameStore({ storage: fakeStorage({ [KEY]: 'Frosty Owl 7' }), rng: () => 0 });
    expect(store.get()).toBe('Frosty Owl 7');
  });

  it('reroll picks, saves and returns a new name, which get then gives', () => {
    const storage = fakeStorage({ [KEY]: 'Frosty Owl 7' });
    const store = createPlayerNameStore({ storage, rng: () => 0 });
    expect(store.reroll()).toBe('Jolly Elf 1');
    expect(store.get()).toBe('Jolly Elf 1');
    expect(storage.data[KEY]).toBe('Jolly Elf 1');
  });

  it('keeps a rerolled name for the visit when storage throws', () => {
    const store = createPlayerNameStore({ storage: throwing, rng: () => 0 });
    expect(store.reroll()).toBe('Jolly Elf 1');
    expect(store.get()).toBe('Jolly Elf 1');
  });
});
