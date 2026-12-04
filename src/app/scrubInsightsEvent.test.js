import { describe, expect, it } from 'vitest';
import { scrubInsightsEvent } from './scrubInsightsEvent.js';

describe('scrubInsightsEvent', () => {
  it('drops a challenge query, sender name included', () => {
    const event = { type: 'pageview', url: 'https://magic.example/?c=420-abc&n=Duy' };
    expect(scrubInsightsEvent(event)).toEqual({ type: 'pageview', url: 'https://magic.example/' });
  });

  it('drops a hash', () => {
    expect(scrubInsightsEvent({ url: 'https://magic.example/#card' }).url).toBe('https://magic.example/');
  });

  it('leaves a clean URL as it is', () => {
    const event = { url: 'https://magic.example/' };
    expect(scrubInsightsEvent(event)).toBe(event);
  });

  it('does not change the event it was given', () => {
    const event = { url: 'https://magic.example/?n=Duy' };
    scrubInsightsEvent(event);
    expect(event.url).toBe('https://magic.example/?n=Duy');
  });
});
