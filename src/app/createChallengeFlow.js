import { challengeOutcome, challengeUrl } from '../game/challenge.js';
import { EVENTS } from '../config.js';
import { MESSAGES } from './messages.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};

/**
 * Challenge links, end to end: shows the friend's score on the start screen, replays their seed,
 * says on the results who won and copies a link to the round just played. Phones and tablets get the
 * laptop-only screen instead, which keeps the link so it can be sent on to a computer. Counts each of
 * those funnel steps (never the friend's name).
 *
 * @param {object} deps
 * @param {import('../game/challenge.js').Challenge | null} deps.challenge  read from the page address
 * @param {string} deps.pageUrl  the address that opened the page
 * @param {{ showChallenge: (text: string) => void }} deps.startScreen
 * @param {{ onCopyLink: (fn: () => void) => void, selectLink: () => void }} deps.results
 * @param {import('../ui/PhoneGate.js').PhoneGate} deps.phoneGate
 * @param {boolean} deps.gatePhone  true on a phone or tablet (see deviceGate.js)
 * @param {Pick<Clipboard, 'writeText'> | undefined} deps.clipboard  missing on insecure pages
 * @param {import('../ui/Toast.js').Toast} deps.toast
 * @param {() => string | null} [deps.getName]  the player's name for the link (none by default)
 * @param {import('../net/createEventLog.js').TrackEvent} [deps.track]  funnel events
 */
export function createChallengeFlow(deps) {
  const { challenge, pageUrl, startScreen, results, track = NO_TRACK, getName = () => null } = deps;
  const banner = challenge ? MESSAGES.challengeBanner(challenge.name, challenge.score) : null;
  let lastLink = '';
  let lastRound = null; // { score, seed } of the last round described, so a renamed player can relink it
  const linkFor = (round) => challengeUrl(pageUrl, { ...round, name: getName() });

  if (challenge) track(EVENTS.CHALLENGE_OPENED, { score: challenge.score });
  if (banner) startScreen.showChallenge(banner);
  results.onCopyLink(async () => {
    const copied = await copyLink(lastLink, deps, () => results.selectLink());
    track(EVENTS.CHALLENGE_SENT, { copied });
  });
  if (deps.gatePhone) {
    track(EVENTS.PHONE_GATED, { challenged: Boolean(challenge) });
    showPhoneGate({ ...deps, track }, banner);
  }

  return {
    /** The friend's seed while the page came from a challenge, so every round replays theirs. */
    challengeSeed: () => challenge?.seed,

    /**
     * What the results panel adds for a finished round: a link to it and, when challenged, who won.
     * @param {{ score: number, seed: number }} stats
     * @returns {{ link: string, challengeLine: string }}
     */
    describe({ score, seed }) {
      lastRound = { score, seed };
      lastLink = linkFor(lastRound);
      const outcome = challengeOutcome(score, challenge);
      const challengeLine = outcome ? MESSAGES.challengeResult[outcome](challenge.name, challenge.score) : '';
      return { link: lastLink, challengeLine };
    },

    /**
     * The last round's link again, with the player's current name (after a 🎲 reroll); Copy then sends it.
     * @returns {string | null} null before any round
     */
    relink() {
      if (!lastRound) return null;
      lastLink = linkFor(lastRound);
      return lastLink;
    },
  };
}

/**
 * Laptop-only screen: the challenge, the link, an email to self; or try anyway.
 * A challenge is sent on as its `/c` preview link, so a chat shows the score card.
 */
function showPhoneGate(deps, banner) {
  const { phoneGate, pageUrl, challenge, track } = deps;
  const link = challenge ? challengeUrl(pageUrl, challenge) : pageUrl;
  const subject = encodeURIComponent(MESSAGES.phoneGateEmailSubject);
  phoneGate.show({
    line: banner ?? MESSAGES.phoneGateGeneric,
    url: link,
    emailHref: `mailto:?subject=${subject}&body=${encodeURIComponent(link)}`,
  });
  phoneGate.onCopy(async () => {
    await copyLink(link, deps, () => phoneGate.selectLink());
    track(EVENTS.GATE_LINK_SENT, { method: 'copy' });
  });
  phoneGate.onEmail(() => track(EVENTS.GATE_LINK_SENT, { method: 'email' }));
  phoneGate.onPlayAnyway(() => phoneGate.hide());
}

/**
 * Copies a link and says so; if the browser refuses, selects it so the player can copy by hand.
 * @returns {Promise<boolean>} true when the clipboard took it
 */
async function copyLink(url, { clipboard, toast }, selectForManualCopy) {
  try {
    await clipboard.writeText(url);
    toast.show(MESSAGES.linkCopied);
    return true;
  } catch (err) {
    // Expected when clipboard access is blocked or missing; the selected link is the fallback.
    console.warn('Clipboard refused', err);
    selectForManualCopy();
    toast.show(MESSAGES.linkCopyFailed);
    return false;
  }
}
