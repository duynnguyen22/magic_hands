import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { createRatingFlow } from './createRatingFlow.js';

/** Fakes: results captures the onRate handler; the flag starts as `rated`. */
function setup({ rated = false } = {}) {
  const results = {
    onRate: vi.fn((fn) => { results.rate = fn; }),
    showRating: vi.fn(), hideRating: vi.fn(), thankRating: vi.fn(),
  };
  const flag = { isSet: vi.fn(() => rated), set: vi.fn() };
  const track = vi.fn();
  return { results, flag, track, flow: createRatingFlow({ results, track, flag }) };
}

describe('createRatingFlow', () => {
  it('registers a rate handler at creation', () => {
    expect(setup().results.onRate).toHaveBeenCalledTimes(1);
  });

  it.each(['good', 'ok', 'bad'])('tracks, remembers and thanks for %s', (value) => {
    const { results, flag, track } = setup();
    results.rate(value);
    expect(track).toHaveBeenCalledWith(EVENTS.RATING_GIVEN, { value });
    expect(flag.set).toHaveBeenCalledTimes(1);
    expect(results.thankRating).toHaveBeenCalledTimes(1);
  });

  it('ignores values other than good, ok, bad', () => {
    const { results, flag, track } = setup();
    results.rate('great');
    results.rate(undefined);
    expect(track).not.toHaveBeenCalled();
    expect(flag.set).not.toHaveBeenCalled();
    expect(results.thankRating).not.toHaveBeenCalled();
  });

  it('an invalid value does not use up the answer', () => {
    const { results, track } = setup();
    results.rate('nope');
    results.rate('ok');
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('a second tap does nothing', () => {
    const { results, flag, track } = setup();
    results.rate('good');
    results.rate('bad');
    expect(track).toHaveBeenCalledTimes(1);
    expect(flag.set).toHaveBeenCalledTimes(1);
    expect(results.thankRating).toHaveBeenCalledTimes(1);
  });

  it('shows the question at round end when not yet rated', () => {
    const { results, flow } = setup({ rated: false });
    flow.onRoundEnd();
    expect(results.showRating).toHaveBeenCalledTimes(1);
    expect(results.hideRating).not.toHaveBeenCalled();
  });

  it('hides the question at round end once rated', () => {
    const { results, flow } = setup({ rated: true });
    flow.onRoundEnd();
    expect(results.hideRating).toHaveBeenCalledTimes(1);
    expect(results.showRating).not.toHaveBeenCalled();
  });
});
