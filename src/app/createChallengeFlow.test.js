import { describe, expect, it, vi } from 'vitest';
import { EVENTS } from '../config.js';
import { createChallengeFlow } from './createChallengeFlow.js';
import { MESSAGES } from './messages.js';

const PAGE = 'https://magic.test/?c=840-1&n=Lan&utm_source=chat';
/** The /c preview link for FRIEND: forwarded, it shows the score card. */
const PREVIEW_LINK = 'https://magic.test/c?c=840-1&n=Lan';
const FRIEND = { score: 840, seed: 1, name: 'Lan' };

/** Fakes that record what the flow asks of the screens. */
function setup({
  challenge = null, getName, gatePhone = false, clipboard = { writeText: vi.fn(async () => {}) }, nav,
  demo = { start: vi.fn(), stop: vi.fn() },
} = {}) {
  const handlers = {};
  const startScreen = { showChallenge: vi.fn() };
  const results = { onCopyLink: (fn) => { handlers.copy = fn; }, selectLink: vi.fn() };
  const phoneGate = {
    show: vi.fn(), hide: vi.fn(), selectLink: vi.fn(),
    onCopy: (fn) => { handlers.gateCopy = fn; }, onPlayAnyway: (fn) => { handlers.playAnyway = fn; },
    onEmail: (fn) => { handlers.gateEmail = fn; }, onShare: (fn) => { handlers.gateShare = fn; },
  };
  const track = vi.fn();
  const toast = { show: vi.fn() };
  const flow = createChallengeFlow({
    challenge, pageUrl: PAGE, startScreen, results, phoneGate, gatePhone, clipboard, toast, track, getName, demo, nav,
  });
  return { flow, startScreen, results, phoneGate, toast, clipboard, handlers, track, demo };
}

describe('createChallengeFlow: the start screen and the round', () => {
  it("shows the friend's score on the start screen", () => {
    const { startScreen } = setup({ challenge: FRIEND });
    expect(startScreen.showChallenge).toHaveBeenCalledWith(MESSAGES.challengeBanner('Lan', 840));
  });

  it('shows no banner without a challenge', () => {
    expect(setup().startScreen.showChallenge).not.toHaveBeenCalled();
  });

  it("replays the friend's seed, or none without a challenge", () => {
    expect(setup({ challenge: FRIEND }).flow.challengeSeed()).toBe(1);
    expect(setup().flow.challengeSeed()).toBeUndefined();
  });
});

describe('createChallengeFlow: the results', () => {
  it('links the round just played and says who won', () => {
    const { flow } = setup({ challenge: FRIEND });
    expect(flow.describe({ score: 900, seed: 77 })).toEqual({
      link: 'https://magic.test/c?c=900-25',
      challengeLine: MESSAGES.challengeResult.won('Lan', 840),
    });
    expect(flow.describe({ score: 100, seed: 1 }).challengeLine).toBe(MESSAGES.challengeResult.lost('Lan', 840));
  });

  it("puts the player's name in the link", () => {
    const { flow } = setup({ getName: () => 'Bao' });
    expect(flow.describe({ score: 300, seed: 5 }).link).toContain('n=Bao');
  });

  it('relinks the last round with the current name, and copies that link', async () => {
    let name = 'Bao';
    const { flow, clipboard, handlers } = setup({ getName: () => name });
    flow.describe({ score: 300, seed: 5 });
    name = 'Mai';
    const link = flow.relink();
    expect(link).toContain('n=Mai');
    expect(link).toContain('c=300-5');
    await handlers.copy();
    expect(clipboard.writeText).toHaveBeenCalledWith(link);
  });

  it('has nothing to relink before a round', () => {
    expect(setup({ getName: () => 'Bao' }).flow.relink()).toBeNull();
  });

  it('says nothing about a challenge when there was none', () => {
    expect(setup().flow.describe({ score: 900, seed: 77 }).challengeLine).toBe('');
  });

  it("copies the last round's link", async () => {
    const { flow, clipboard, toast, handlers } = setup();
    const { link } = flow.describe({ score: 300, seed: 5 });
    await handlers.copy();
    expect(clipboard.writeText).toHaveBeenCalledWith(link);
    expect(toast.show).toHaveBeenCalledWith(MESSAGES.linkCopied);
  });

  it('selects the link for a manual copy when the clipboard refuses', async () => {
    const clipboard = { writeText: vi.fn(async () => { throw new Error('denied'); }) };
    const { flow, results, toast, handlers } = setup({ clipboard });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    flow.describe({ score: 300, seed: 5 });
    await handlers.copy();
    expect(results.selectLink).toHaveBeenCalled();
    expect(toast.show).toHaveBeenCalledWith(MESSAGES.linkCopyFailed);
  });
});

describe('createChallengeFlow: the laptop-only screen', () => {
  it('shows on a phone, with the challenge preview link and an email to send it on', () => {
    const { phoneGate } = setup({ challenge: FRIEND, gatePhone: true });
    const shown = phoneGate.show.mock.calls[0][0];
    expect(shown.url).toBe(PREVIEW_LINK);
    expect(shown.line).toBe(MESSAGES.challengeBanner('Lan', 840));
    expect(shown.emailHref.startsWith('mailto:?')).toBe(true);
    expect(shown.emailHref).toContain(encodeURIComponent(PREVIEW_LINK));
  });

  it('copies the challenge preview link from the laptop-only screen', async () => {
    const { clipboard, handlers } = setup({ challenge: FRIEND, gatePhone: true });
    await handlers.gateCopy();
    expect(clipboard.writeText).toHaveBeenCalledWith(PREVIEW_LINK);
  });

  it('lets the phone player try anyway', () => {
    const { phoneGate, handlers } = setup({ gatePhone: true });
    handlers.playAnyway();
    expect(phoneGate.hide).toHaveBeenCalled();
  });

  it('copies the page link from the laptop-only screen', async () => {
    const { clipboard, handlers } = setup({ gatePhone: true });
    await handlers.gateCopy();
    expect(clipboard.writeText).toHaveBeenCalledWith(PAGE);
  });

  it('stays hidden on a laptop', () => {
    expect(setup().phoneGate.show).not.toHaveBeenCalled();
  });
});

describe('createChallengeFlow: the attract demo behind the laptop-only screen', () => {
  it('starts once, after the screen shows; never on a laptop', () => {
    const { phoneGate, demo } = setup({ gatePhone: true });
    expect(demo.start).toHaveBeenCalledTimes(1);
    expect(demo.start.mock.invocationCallOrder[0]).toBeGreaterThan(phoneGate.show.mock.invocationCallOrder[0]);
    expect(setup().demo.start).not.toHaveBeenCalled();
  });

  it('stops the demo, then hides the screen, then counts try anyway', () => {
    const friend = setup({ challenge: FRIEND, gatePhone: true });
    friend.handlers.playAnyway();
    expect(friend.demo.stop.mock.invocationCallOrder[0]).toBeLessThan(friend.phoneGate.hide.mock.invocationCallOrder[0]);
    expect(friend.track).toHaveBeenCalledWith(EVENTS.GATE_TRY_ANYWAY, { challenged: true });
    const plain = setup({ gatePhone: true });
    plain.handlers.playAnyway();
    expect(plain.track).toHaveBeenCalledWith(EVENTS.GATE_TRY_ANYWAY, { challenged: false });
  });
});

describe('createChallengeFlow: the share button', () => {
  const share = () => vi.fn(async () => {});

  it('shows only where the phone has a share sheet', () => {
    expect(setup({ gatePhone: true }).phoneGate.show.mock.calls[0][0].canShare).toBe(false);
    const withShare = setup({ gatePhone: true, nav: { share: share() } });
    expect(withShare.phoneGate.show.mock.calls[0][0].canShare).toBe(true);
  });

  it('shares the link and counts it, leaving the clipboard alone', async () => {
    const nav = { share: share() };
    const { handlers, track, clipboard } = setup({ challenge: FRIEND, gatePhone: true, nav });
    await handlers.gateShare();
    expect(nav.share).toHaveBeenCalledWith({
      title: MESSAGES.phoneGateShareTitle, text: MESSAGES.phoneGateShareText, url: PREVIEW_LINK,
    });
    expect(track).toHaveBeenCalledWith(EVENTS.GATE_LINK_SENT, { method: 'share' });
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it('counts nothing when the player closes the share sheet', async () => {
    const nav = { share: vi.fn(async () => { throw Object.assign(new Error('closed'), { name: 'AbortError' }); }) };
    const { handlers, track, clipboard } = setup({ gatePhone: true, nav });
    await handlers.gateShare();
    expect(track).not.toHaveBeenCalledWith(EVENTS.GATE_LINK_SENT, expect.anything());
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it('falls back to copying the link when the share fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const nav = { share: vi.fn(async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); }) };
    const { handlers, track, clipboard } = setup({ gatePhone: true, nav });
    await handlers.gateShare();
    expect(clipboard.writeText).toHaveBeenCalledWith(PAGE);
    expect(track).toHaveBeenCalledWith(EVENTS.GATE_LINK_SENT, { method: 'copy' });
  });
});

describe('createChallengeFlow: funnel events', () => {
  it("counts an opened challenge by its score, never the friend's name", () => {
    expect(setup({ challenge: FRIEND }).track).toHaveBeenCalledWith(EVENTS.CHALLENGE_OPENED, { score: 840 });
    expect(setup().track).not.toHaveBeenCalledWith(EVENTS.CHALLENGE_OPENED, expect.anything());
  });

  it('counts a phone that got the laptop-only screen', () => {
    expect(setup({ challenge: FRIEND, gatePhone: true }).track)
      .toHaveBeenCalledWith(EVENTS.PHONE_GATED, { challenged: true });
    expect(setup().track).not.toHaveBeenCalledWith(EVENTS.PHONE_GATED, expect.anything());
  });

  it('counts a challenge sent from the results, copied or copied by hand', async () => {
    const copied = setup();
    copied.flow.describe({ score: 300, seed: 5 });
    await copied.handlers.copy();
    expect(copied.track).toHaveBeenCalledWith(EVENTS.CHALLENGE_SENT, { copied: true });

    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const refused = setup({ clipboard: { writeText: vi.fn(async () => { throw new Error('denied'); }) } });
    refused.flow.describe({ score: 300, seed: 5 });
    await refused.handlers.copy();
    expect(refused.track).toHaveBeenCalledWith(EVENTS.CHALLENGE_SENT, { copied: false });
  });

  it('counts a link sent on from the laptop-only screen, by copy or email', async () => {
    const { handlers, track } = setup({ gatePhone: true });
    await handlers.gateCopy();
    handlers.gateEmail();
    expect(track).toHaveBeenCalledWith(EVENTS.GATE_LINK_SENT, { method: 'copy' });
    expect(track).toHaveBeenCalledWith(EVENTS.GATE_LINK_SENT, { method: 'email' });
  });
});
