import { describe, expect, it, vi } from 'vitest';
import { createEventLog } from './createEventLog.js';

const PROJECT_URL = 'https://proj.supabase.co';
const KEY = 'sb_publishable_test';

function setup(overrides = {}) {
  const fetch = overrides.fetch ?? vi.fn(async () => ({ ok: true, status: 201 }));
  const log = createEventLog({
    url: PROJECT_URL, key: KEY, session: 's-1', baseProps: { env: 'test' }, ...overrides, fetch,
  });
  return { log, fetch };
}

/** What the nth request carried. */
const sent = (fetch, n = 0) => {
  const [url, init] = fetch.mock.calls[n];
  return { url, init, body: JSON.parse(init.body) };
};

describe('createEventLog', () => {
  it('posts the event, its props, the session and the base props to the events table', async () => {
    const { log, fetch } = setup();
    await log.track('rush_finished', { score: 840 });
    const { url, init, body } = sent(fetch);
    expect(url).toBe(`${PROJECT_URL}/rest/v1/events`);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' });
    expect(body).toEqual({ name: 'rush_finished', props: { env: 'test', score: 840, session: 's-1' } });
  });

  it('accepts the project url with a trailing slash', async () => {
    const { log, fetch } = setup({ url: `${PROJECT_URL}/` });
    await log.track('page_opened');
    expect(sent(fetch).url).toBe(`${PROJECT_URL}/rest/v1/events`);
  });

  it('does nothing without a project url or key (local dev, forks)', async () => {
    for (const missing of [{ url: '' }, { key: undefined }]) {
      const { log, fetch } = setup(missing);
      await log.track('page_opened');
      await log.once('first_gesture');
      expect(fetch).not.toHaveBeenCalled();
    }
  });

  it('sends a once-event only the first time on this page', async () => {
    const { log, fetch } = setup();
    await log.once('first_gesture');
    await log.once('first_gesture');
    await log.once('camera_started');
    expect(fetch.mock.calls.map((_, n) => sent(fetch, n).body.name)).toEqual(['first_gesture', 'camera_started']);
  });

  it('never breaks the game when the network fails', async () => {
    const rejecting = setup({ fetch: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) });
    await expect(rejecting.log.track('page_opened')).resolves.toBeUndefined();
    const throwing = setup({ fetch: vi.fn(() => { throw new TypeError('blocked'); }) });
    await expect(throwing.log.track('page_opened')).resolves.toBeUndefined();
  });

  it('refuses an empty or over-long event name: a programmer error', () => {
    const { log } = setup();
    expect(() => log.track('')).toThrow();
    expect(() => log.track('x'.repeat(41))).toThrow();
  });
});
