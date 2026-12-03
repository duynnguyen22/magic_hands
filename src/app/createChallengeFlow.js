import { challengeOutcome, challengeUrl } from '../game/challenge.js';
import { MESSAGES } from './messages.js';

/**
 * Challenge links, end to end: shows the friend's score on the start screen, replays their seed,
 * says on the results who won and copies a link to the round just played. Phones and tablets get the
 * laptop-only screen instead, which keeps the link so it can be sent on to a computer.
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
 */
export function createChallengeFlow(deps) {
  const { challenge, pageUrl, startScreen, results } = deps;
  const banner = challenge ? MESSAGES.challengeBanner(challenge.name, challenge.score) : null;
  let lastLink = '';

  if (banner) startScreen.showChallenge(banner);
  results.onCopyLink(() => copyLink(lastLink, deps, () => results.selectLink()));
  if (deps.gatePhone) showPhoneGate(deps, banner);

  return {
    /** The friend's seed while the page came from a challenge, so every round replays theirs. */
    challengeSeed: () => challenge?.seed,

    /**
     * What the results panel adds for a finished round: a link to it and, when challenged, who won.
     * @param {{ score: number, seed: number }} stats
     * @returns {{ link: string, challengeLine: string }}
     */
    describe({ score, seed }) {
      lastLink = challengeUrl(pageUrl, { score, seed });
      const outcome = challengeOutcome(score, challenge);
      const challengeLine = outcome ? MESSAGES.challengeResult[outcome](challenge.name, challenge.score) : '';
      return { link: lastLink, challengeLine };
    },
  };
}

/** Laptop-only screen: the challenge, the link, an email to self; or try anyway. */
function showPhoneGate(deps, banner) {
  const { phoneGate, pageUrl } = deps;
  const subject = encodeURIComponent(MESSAGES.phoneGateEmailSubject);
  phoneGate.show({
    line: banner ?? MESSAGES.phoneGateGeneric,
    url: pageUrl,
    emailHref: `mailto:?subject=${subject}&body=${encodeURIComponent(pageUrl)}`,
  });
  phoneGate.onCopy(() => copyLink(pageUrl, deps, () => phoneGate.selectLink()));
  phoneGate.onPlayAnyway(() => phoneGate.hide());
}

/** Copies a link and says so; if the browser refuses, selects it so the player can copy by hand. */
async function copyLink(url, { clipboard, toast }, selectForManualCopy) {
  try {
    await clipboard.writeText(url);
    toast.show(MESSAGES.linkCopied);
  } catch (err) {
    // Expected when clipboard access is blocked or missing; the selected link is the fallback.
    console.warn('Clipboard refused', err);
    selectForManualCopy();
    toast.show(MESSAGES.linkCopyFailed);
  }
}
