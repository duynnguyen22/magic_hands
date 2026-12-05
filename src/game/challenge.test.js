import { describe, expect, it } from 'vitest';
import { CHALLENGE } from '../config.js';
import { challengeOutcome, challengeQuery, challengeUrl, readChallenge } from './challenge.js';

const SEED = 3_000_000_000;

describe('challenge links', () => {
  it('round-trips score, seed and name through the query string', () => {
    const query = challengeQuery({ score: 840, seed: SEED, name: 'Jolly Elf 42' });
    expect(readChallenge(`?${query}`)).toEqual({ score: 840, seed: SEED, name: 'Jolly Elf 42' });
  });

  it('works without a name', () => {
    expect(readChallenge(`?${challengeQuery({ score: 0, seed: 7 })}`)).toEqual({ score: 0, seed: 7, name: null });
  });

  it('keeps other query parameters out of the way', () => {
    const query = challengeQuery({ score: 120, seed: 9 });
    expect(readChallenge(`?utm_source=zalo&${query}`)).toMatchObject({ score: 120, seed: 9 });
  });

  it('returns null when there is no challenge', () => {
    expect(readChallenge('')).toBeNull();
    expect(readChallenge('?utm_source=zalo')).toBeNull();
  });

  it.each([
    ['not a challenge', 'abc'],
    ['no seed', '840'],
    ['negative score', '-5-1'],
    ['decimal score', '8.5-1'],
    ['score over the cap', `${CHALLENGE.MAX_SCORE + 1}-1`],
    ['seed over 32 bits', `840-${(2 ** 32).toString(36)}`],
    ['junk after the seed', '840-1a-x'],
  ])('rejects a tampered link: %s', (_why, value) => {
    expect(readChallenge(`?${CHALLENGE.PARAM}=${value}`)).toBeNull();
  });

  it('cleans the name: no markup, trimmed, capped', () => {
    const long = 'A'.repeat(CHALLENGE.NAME_MAX_CHARS + 10);
    const read = (name) => readChallenge(`?${challengeQuery({ score: 1, seed: 1, name })}`).name;
    expect(read('<b>Bob</b>')).toBe('bBobb');
    expect(read('  Lan  ')).toBe('Lan');
    expect(read(long)).toHaveLength(CHALLENGE.NAME_MAX_CHARS);
    expect(read('Nguyễn Văn A')).toBe('Nguyễn Văn A');
    expect(read('   ')).toBeNull();
  });
});

describe('challengeUrl', () => {
  it('puts the challenge on the page address, dropping any old query', () => {
    expect(challengeUrl('https://magic.test/', { score: 840, seed: 35 })).toBe('https://magic.test/c?c=840-z');
    expect(challengeUrl('https://magic.test/?c=1-1&n=Old#top', { score: 840, seed: 35 })).toBe('https://magic.test/c?c=840-z');
    expect(challengeUrl('http://localhost:5173/c?c=5-a', { score: 7, seed: 35 })).toBe('http://localhost:5173/c?c=7-z');
  });
});

describe('challengeOutcome', () => {
  const friend = { score: 840, seed: 1, name: 'Lan' };

  it('is null when nobody challenged the player', () => {
    expect(challengeOutcome(900, null)).toBeNull();
  });

  it('says won, tied or lost against the friend\'s score', () => {
    expect(challengeOutcome(841, friend)).toBe('won');
    expect(challengeOutcome(840, friend)).toBe('tied');
    expect(challengeOutcome(839, friend)).toBe('lost');
  });
});
