import { describe, expect, it, vi } from 'vitest';
import { createLeaderboardFlow } from './createLeaderboardFlow.js';
import { dailySeed } from '../game/dailyChallenge.js';

const TOP = [{ name: 'Lan', score: 900 }];
const NOW = new Date('2026-12-10T12:00:00Z');
/** A promise the test settles by hand, to order the awaits of two rounds. */
function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

function setup({ isEnabled = true, submit, top, topDaily, isKeyboard = false, relink } = {}) {
  const handlers = {};
  const results = {
    onRerollName: (fn) => { handlers.reroll = fn; }, setName: vi.fn(), setLink: vi.fn(), hideLeaderboard: vi.fn(),
    showLeaderboardLoading: vi.fn(), showLeaderboardError: vi.fn(), showLeaderboard: vi.fn(),
  };
  const leaderboard = {
    isEnabled,
    submit: vi.fn(submit ?? (async () => ({ rank: 2, total: 40 }))),
    top: vi.fn(top ?? (async () => TOP)),
    topDaily: vi.fn(topDaily ?? (async () => null)), // a database without the daily board
  };
  const flow = createLeaderboardFlow({
    leaderboard, results, getName: () => 'Lan', rerollName: () => 'Bao', isKeyboardOnly: () => isKeyboard, relink,
    today: () => NOW,
  });
  return { flow, results, leaderboard, handlers };
}

describe('createLeaderboardFlow', () => {
  it('sets a rerolled name on the results', () => {
    const { handlers, results } = setup();
    handlers.reroll();
    expect(results.setName).toHaveBeenCalledWith('Bao');
    expect(results.setLink).not.toHaveBeenCalled(); // no round yet, so no link to rebuild
  });

  it('rebuilds the challenge link with the rerolled name', () => {
    const { handlers, results } = setup({ relink: () => 'https://magic.test/?c=900-25&n=Bao' });
    handlers.reroll();
    expect(results.setLink).toHaveBeenCalledWith('https://magic.test/?c=900-25&n=Bao');
  });

  it('leaves the name label to setName: a round never writes it', async () => {
    const { flow, results } = setup();
    await flow.onRoundEnd({ score: 500, hits: 5 });
    expect(results.setName).not.toHaveBeenCalled();
  });

  it('hides the board when the leaderboard is off', async () => {
    const { flow, results, leaderboard } = setup({ isEnabled: false });
    await flow.onRoundEnd({ score: 500, hits: 5 });
    expect(results.hideLeaderboard).toHaveBeenCalled();
    expect(results.showLeaderboardLoading).not.toHaveBeenCalled();
    expect(leaderboard.submit).not.toHaveBeenCalled();
  });

  it('submits the round, then shows the top with your rank', async () => {
    const { flow, results, leaderboard } = setup();
    await flow.onRoundEnd({ score: 500, hits: 5 });
    expect(results.showLeaderboardLoading).toHaveBeenCalledWith();
    expect(leaderboard.submit).toHaveBeenCalledWith({ name: 'Lan', score: 500, hits: 5, day: null });
    expect(results.showLeaderboard).toHaveBeenCalledWith({
      top: TOP, name: 'Lan', rank: 2, total: 40, isKeyboard: false, daily: null, initialTab: 'all',
    });
  });

  it('does not submit a keyboard-only round, but still shows the board', async () => {
    const { flow, results, leaderboard } = setup({ isKeyboard: true });
    await flow.onRoundEnd({ score: 500, hits: 5 });
    expect(leaderboard.submit).not.toHaveBeenCalled();
    expect(results.showLeaderboard).toHaveBeenCalledWith({
      top: TOP, name: 'Lan', rank: null, total: null, isKeyboard: true, daily: null, initialTab: 'all',
    });
  });

  it("submits a Daily challenge round with its day and opens on today's board", async () => {
    const DAILY_TOP = [{ name: 'Lan', score: 500 }];
    const { flow, results, leaderboard } = setup({
      submit: async () => ({ rank: 2, total: 40, dayRank: 1, dayTotal: 3 }), topDaily: async () => DAILY_TOP,
    });
    await flow.onRoundEnd({ score: 500, hits: 5, seed: dailySeed('2026-12-10') });
    expect(leaderboard.submit).toHaveBeenCalledWith({ name: 'Lan', score: 500, hits: 5, day: '2026-12-10' });
    expect(leaderboard.topDaily).toHaveBeenCalledWith('2026-12-10');
    expect(results.showLeaderboard).toHaveBeenCalledWith(expect.objectContaining({
      daily: { top: DAILY_TOP, rank: 1, total: 3 }, initialTab: 'daily',
    }));
  });

  it("an ordinary round still shows today's board on its tab, without a daily rank", async () => {
    const { flow, results, leaderboard } = setup({ topDaily: async () => [] });
    await flow.onRoundEnd({ score: 500, hits: 5, seed: 12345 });
    expect(leaderboard.topDaily).toHaveBeenCalledWith('2026-12-10');
    expect(results.showLeaderboard).toHaveBeenCalledWith(expect.objectContaining({
      daily: { top: [], rank: null, total: null }, initialTab: 'all',
    }));
  });

  it('does not submit an implausible score', async () => {
    const { flow, results, leaderboard } = setup();
    await flow.onRoundEnd({ score: 999999, hits: 1 });
    expect(leaderboard.submit).not.toHaveBeenCalled();
    expect(results.showLeaderboard).toHaveBeenCalledWith(expect.objectContaining({ rank: null, total: null }));
  });

  it('shows the board without a rank when the submit failed', async () => {
    const { flow, results } = setup({ submit: async () => null });
    await flow.onRoundEnd({ score: 500, hits: 5 });
    expect(results.showLeaderboard).toHaveBeenCalledWith(expect.objectContaining({ rank: null, total: null }));
  });

  it('shows an error when the top list is unavailable', async () => {
    const { flow, results } = setup({ top: async () => null });
    await flow.onRoundEnd({ score: 500, hits: 5 });
    expect(results.showLeaderboardError).toHaveBeenCalled();
    expect(results.showLeaderboard).not.toHaveBeenCalled();
  });

  it('shows nothing for a round another round replaced while it waited', async () => {
    const firstSubmit = deferred();
    const { flow, results, leaderboard } = setup();
    leaderboard.submit.mockReturnValueOnce(firstSubmit.promise);
    const first = flow.onRoundEnd({ score: 500, hits: 5 });
    await flow.onRoundEnd({ score: 600, hits: 6 });
    firstSubmit.resolve({ rank: 1, total: 1 });
    await first;
    expect(leaderboard.top).toHaveBeenCalledTimes(1); // only the second round asked
    expect(results.showLeaderboard).toHaveBeenCalledTimes(1);
    expect(results.showLeaderboard).toHaveBeenCalledWith(expect.objectContaining({ rank: 2 })); // the second round's
  });

  it('shows no error for a stale round whose top list failed', async () => {
    const firstTop = deferred();
    const { flow, results, leaderboard } = setup();
    leaderboard.top.mockReturnValueOnce(firstTop.promise);
    const first = flow.onRoundEnd({ score: 500, hits: 5 });
    await Promise.resolve(); // let the first round reach its top() request
    await Promise.resolve();
    await flow.onRoundEnd({ score: 600, hits: 6 });
    firstTop.resolve(null);
    await first;
    expect(results.showLeaderboardError).not.toHaveBeenCalled();
  });
});
