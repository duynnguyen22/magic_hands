import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEADERBOARD, PLAYER_NAMES } from '../src/config.js';
import { PRESET_NAME_PATTERN } from '../src/app/playerName.js';
import { scoreBounds } from '../src/game/maxScore.js';

/** Every migration that defines submit_score: each copy must match the JS rules. */
const MIGRATIONS = ['20261204000000_leaderboard.sql', '20261210000000_daily.sql'];

/** Words of `name constant text[] := array['A', 'B'];` in order. */
function sqlWords(sql, name) {
  const match = new RegExp(`${name} constant text\\[\\] := array\\[([^\\]]*)\\]`).exec(sql);
  expect(match, `${name} array`).not.toBeNull();
  return match[1].split(',').map((word) => word.trim().replace(/^'|'$/g, ''));
}

/** Value of `name constant integer := 99;`. */
function sqlInteger(sql, name) {
  const match = new RegExp(`\\b${name} constant integer := (\\d+);`).exec(sql);
  expect(match, `${name} constant`).not.toBeNull();
  return Number(match[1]);
}

describe.each(MIGRATIONS)('leaderboard migration %s stays in sync with the JS config', (file) => {
  /** The migration text; read per test so a missing file fails the test, not the collection. */
  const readSql = () => readFileSync(new URL(`./migrations/${file}`, import.meta.url), 'utf8');

  it('has the same adjectives and nouns, in order', () => {
    const sql = readSql();
    expect(sqlWords(sql, 'adjectives')).toEqual([...PLAYER_NAMES.ADJECTIVES]);
    expect(sqlWords(sql, 'nouns')).toEqual([...PLAYER_NAMES.NOUNS]);
  });

  it('has the same number and hit caps', () => {
    const sql = readSql();
    expect(sqlInteger(sql, 'max_number')).toBe(PLAYER_NAMES.MAX_NUMBER);
    expect(sqlInteger(sql, 'max_hits')).toBe(LEADERBOARD.MAX_HITS);
  });

  it('has the same score bounds', () => {
    const sql = readSql();
    const { maxPerHit, maxBonuses, bonusExtra } = scoreBounds();
    expect(sqlInteger(sql, 'max_per_hit')).toBe(maxPerHit);
    expect(sqlInteger(sql, 'max_bonuses')).toBe(maxBonuses);
    expect(sqlInteger(sql, 'bonus_extra')).toBe(bonusExtra);
  });

  it('checks names with the same pattern as playerName.js', () => {
    const match = /regexp_match\(p_name, '([^']*)'\)/.exec(readSql());
    expect(match, 'regexp_match call').not.toBeNull();
    expect(match[1]).toBe(PRESET_NAME_PATTERN);
  });

  it('runs both functions with an empty search_path and schema-qualified tables', () => {
    const sql = readSql();
    expect(sql.match(/^set search_path = ''$/gm)).toHaveLength(2);
    const bodies = sql.split('$$').filter((_, i) => i % 2 === 1).join('\n').replace(/--.*$/gm, '');
    const unqualified = [...bodies.matchAll(/\b(?:from|join|insert into)\s+(?!public\.|\()(\w+)/g)].map((m) => m[1]);
    expect(unqualified).toEqual([]);
  });
});
