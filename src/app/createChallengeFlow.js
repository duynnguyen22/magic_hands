import { challengeOutcome, challengeUrl } from '../game/challenge.js';
import { EVENTS } from '../config.js';
import { canShareNatively, shareNatively } from '../share/nativeShare.js';
import { MESSAGES } from './messages.js';

/** Without an event log, nothing is counted. */
const NO_TRACK = () => {};
/** Without an attract demo, the gate has nothing running behind it. */
const NO_DEMO = Object.freeze({ start: () => {}, stop: () => {} });

/**
 * Challenge links, end to end: shows the friend's score on the start screen, replays their seed,
 * says on the results who won and copies a link to the round just played. Phones and tablets get the
 * laptop-only screen instead: the link to send on to a computer (copy, the phone's share sheet or email),
 * the attract demo building the yard behind it, and "Try anyway". Counts each of those funnel steps
 * (never the friend's name).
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
 * @param {{ start: () => void, stop: () => void }} [deps.demo]  the attract loop behind the gate (none by default)
 * @param {Pick<Navigator, 'share' | 'canShare'> | undefined} [deps.nav]  `navigator`, for the share sheet
 *   (without it the share button stays hidden)
 */
export function createChallengeFlow(deps) {
  const { challenge, pageUrl, startScreen, results, track = NO_TRACK, demo = NO_DEMO, getName = () => null } = deps;
  const banner = challenge ? MESSAGES.challengeBanner(challenge.name, challenge.score) : null;
  const rounds = roundLinks(challenge, (round) => challengeUrl(pageUrl, { ...round, name: getName() }));

  if (challenge) track(EVENTS.CHALLENGE_OPENED, { score: challenge.score });
  if (banner) startScreen.showChallenge(banner);
  results.onCopyLink(async () => {
    const copied = await copyLink(rounds.lastLink(), deps, () => results.selectLink());
    track(EVENTS.CHALLENGE_SENT, { copied });
  });
  if (deps.gatePhone) {
    track(EVENTS.PHONE_GATED, { challenged: Boolean(challenge) });
    showPhoneGate({ ...deps, track, demo }, banner);
  }

  return {
    /** The friend's seed while the page came from a challenge, so every round replays theirs. */
    challengeSeed: () => challenge?.seed,
    describe: rounds.describe,
    relink: rounds.relink,
  };
}

/**
 * The results' link to the last round (kept apart so createChallengeFlow stays under 40 lines).
 * @param {import('../game/challenge.js').Challenge | null} challenge
 * @param {(round: { score: number, seed: number }) => string} linkFor  the link with the current name
 */
function roundLinks(challenge, linkFor) {
  let lastLink = '';
  let lastRound = null; // { score, seed } of the last round described, so a renamed player can relink it
  return {
    lastLink: () => lastLink,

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
 * Laptop-only screen: the challenge, the link (copy, share sheet, email to self), the yard building
 * itself behind it; or try anyway. A challenge is sent on as its `/c` preview link, so a chat shows the score card.
 */
function showPhoneGate(deps, banner) {
  const { phoneGate, pageUrl, challenge, track, demo, nav } = deps;
  const link = challenge ? challengeUrl(pageUrl, challenge) : pageUrl;
  const subject = encodeURIComponent(MESSAGES.phoneGateEmailSubject);
  const shareData = { title: MESSAGES.phoneGateShareTitle, text: MESSAGES.phoneGateShareText, url: link };
  phoneGate.show({
    line: banner ?? MESSAGES.phoneGateGeneric,
    url: link,
    emailHref: `mailto:?subject=${subject}&body=${encodeURIComponent(link)}`,
    canShare: canShareNatively(nav, shareData),
  });
  phoneGate.onCopy(async () => {
    await copyLink(link, deps, () => phoneGate.selectLink());
    track(EVENTS.GATE_LINK_SENT, { method: 'copy' });
  });
  phoneGate.onShare(() => shareGateLink(deps, shareData));
  phoneGate.onEmail(() => track(EVENTS.GATE_LINK_SENT, { method: 'email' }));
  phoneGate.onPlayAnyway(() => {
    demo.stop(); // the yard is emptied before the start screen shows
    phoneGate.hide();
    track(EVENTS.GATE_TRY_ANYWAY, { challenged: Boolean(challenge) });
  });
  demo.start(); // after show: the yard builds itself behind the gate
}

/**
 * The share sheet; a refused share falls back to copying, a closed sheet does nothing.
 * @param {object} deps  the flow's deps (phoneGate, nav, clipboard, toast, track)
 * @param {import('../share/nativeShare.js').ShareLink} shareData
 */
async function shareGateLink(deps, shareData) {
  const outcome = await shareNatively(deps.nav, shareData);
  if (outcome === 'shared') {
    deps.track(EVENTS.GATE_LINK_SENT, { method: 'share' });
    return;
  }
  if (outcome === 'cancelled') return; // the player closed the sheet: nothing was sent, nothing to fix
  await copyLink(shareData.url, deps, () => deps.phoneGate.selectLink()); // 'failed' / 'unsupported'
  deps.track(EVENTS.GATE_LINK_SENT, { method: 'copy' });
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
