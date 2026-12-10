import { describe, expect, it, vi } from 'vitest';
import { LEADERBOARD } from '../config.js';
import { createLeaderboard } from './createLeaderboard.js';

const PROJECT_URL = 'https://proj.supabase.co';
const KEY = 'sb_publishable_test';
const HEADERS = { apikey: KEY, 'Content-Type': 'application/json' };

const okJson = (json) => vi.fn(async () => ({ ok: true, status: 200, json: async () => json }));

function setup(overrides = {}) {
  const fetch = overrides.fetch ?? okJson([]);
  const board = createLeaderboard({ url: PROJECT_URL, key: KEY, env: 'test', ...overrides, fetch });
  return { board, fetch };
}

/** What the nth request carried. */
const sent = (fetch, n = 0) => {
  const [url, init] = fetch.mock.calls[n];
  return { url, init, body: JSON.parse(init.body) };
};

const SCORE = { name: 'Jolly Elf 7', score: 840, hits: 31 };

describe('createLeaderboard', () => {
  it('is enabled only with a project url and key', () => {
    expect(setup().board.isEnabled).toBe(true);
    expect(setup({ url: '' }).board.isEnabled).toBe(false);
    expect(setup({ key: undefined }).board.isEnabled).toBe(false);
  });

  it('submit posts the score to submit_score and maps the rank', async () => {
    const { board, fetch } = setup({ fetch: okJson([{ player_rank: 3, player_count: '57' }]) });
    await expect(board.submit(SCORE)).resolves.toEqual({ rank: 3, total: 57, dayRank: null, dayTotal: null });
    const { url, init, body } = sent(fetch);
    expect(url).toBe(`${PROJECT_URL}/rest/v1/rpc/submit_score`);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual(HEADERS);
    expect(body).toEqual({ p_name: 'Jolly Elf 7', p_score: 840, p_hits: 31, p_env: 'test' });
  });

  it('a daily round sends its day and maps the daily rank', async () => {
    const { board, fetch } = setup({ fetch: okJson([{ player_rank: 3, player_count: 57, day_rank: '1', day_count: 4 }]) });
    await expect(board.submit({ ...SCORE, day: '2026-12-10' })).resolves.toEqual({ rank: 3, total: 57, dayRank: 1, dayTotal: 4 });
    expect(sent(fetch).body).toEqual({ p_name: 'Jolly Elf 7', p_score: 840, p_hits: 31, p_env: 'test', p_day: '2026-12-10' });
  });

  it('topDaily posts the day to top_daily_scores', async () => {
    const { board, fetch } = setup({ fetch: okJson([{ name: 'A B 1', score: 900 }]) });
    await expect(board.topDaily('2026-12-10')).resolves.toEqual([{ name: 'A B 1', score: 900 }]);
    const { url, body } = sent(fetch);
    expect(url).toBe(`${PROJECT_URL}/rest/v1/rpc/top_daily_scores`);
    expect(body).toEqual({ p_env: 'test', p_day: '2026-12-10', p_limit: 10 });
  });

  it('top posts to top_scores and maps the rows', async () => {
    const { board, fetch } = setup({ fetch: okJson([{ name: 'A B 1', score: '900' }, { name: 'C D 2', score: 800 }]) });
    await expect(board.top()).resolves.toEqual([{ name: 'A B 1', score: 900 }, { name: 'C D 2', score: 800 }]);
    const { url, init, body } = sent(fetch);
    expect(url).toBe(`${PROJECT_URL}/rest/v1/rpc/top_scores`);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual(HEADERS);
    expect(body).toEqual({ p_env: 'test', p_limit: 10 });
  });

  it('top accepts an empty board', async () => {
    await expect(setup().board.top()).resolves.toEqual([]);
  });

  it('accepts the project url with a trailing slash', async () => {
    const { board, fetch } = setup({ url: `${PROJECT_URL}//` });
    await board.top();
    expect(sent(fetch).url).toBe(`${PROJECT_URL}/rest/v1/rpc/top_scores`);
  });

  it('resolves null and sends nothing when disabled', async () => {
    const { board, fetch } = setup({ url: '' });
    await expect(board.submit(SCORE)).resolves.toBeNull();
    await expect(board.top()).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('resolves null on a non-ok response', async () => {
    const fetch = vi.fn(async () => ({ ok: false, status: 500, json: async () => [] }));
    const { board } = setup({ fetch });
    await expect(board.submit(SCORE)).resolves.toBeNull();
    await expect(board.top()).resolves.toBeNull();
  });

  it('resolves null when the network fails, rejecting or throwing', async () => {
    const rejecting = setup({ fetch: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) });
    await expect(rejecting.board.submit(SCORE)).resolves.toBeNull();
    await expect(rejecting.board.top()).resolves.toBeNull();
    const throwing = setup({ fetch: vi.fn(() => { throw new TypeError('blocked'); }) });
    await expect(throwing.board.submit(SCORE)).resolves.toBeNull();
    await expect(throwing.board.top()).resolves.toBeNull();
  });

  it('gives up on a hung request after TIMEOUT_MS and resolves null', async () => {
    const controller = new AbortController();
    const timeoutSignal = vi.fn(() => controller.signal);
    // Never answers; only the abort signal ends it, as a real fetch does.
    const fetch = vi.fn((url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError')));
    }));
    const { board } = setup({ fetch, timeoutSignal });
    const pending = board.top();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(timeoutSignal).toHaveBeenCalledWith(LEADERBOARD.TIMEOUT_MS);
    expect(sent(fetch).init.signal).toBe(controller.signal);
    controller.abort();
    await expect(pending).resolves.toBeNull();
  });

  it('resolves null when the body is not JSON', async () => {
    const fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad'); } }));
    const { board } = setup({ fetch });
    await expect(board.submit(SCORE)).resolves.toBeNull();
    await expect(board.top()).resolves.toBeNull();
  });

  it('submit resolves null on a body of the wrong shape', async () => {
    for (const json of [null, {}, [], [{}], [{ player_rank: 1 }], [{ player_rank: 'x', player_count: 2 }], 'ok']) {
      await expect(setup({ fetch: okJson(json) }).board.submit(SCORE)).resolves.toBeNull();
    }
  });

  it('top resolves null on a body of the wrong shape', async () => {
    for (const json of [null, {}, 'ok', [null], [{ name: 'A', score: 'x' }], [{ name: 'A', score: 1 }, 5]]) {
      await expect(setup({ fetch: okJson(json) }).board.top()).resolves.toBeNull();
    }
  });
});
