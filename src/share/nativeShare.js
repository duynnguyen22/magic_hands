/**
 * @typedef {'shared' | 'cancelled' | 'unsupported' | 'failed'} ShareOutcome
 * @typedef {{ title: string, text: string, url: string }} ShareLink
 */

/**
 * Whether the system share sheet can send this link (phones; most desktops can't).
 * @param {Pick<Navigator, 'share' | 'canShare'> | undefined} nav  `navigator`, injected
 * @param {ShareLink} data
 * @returns {boolean}
 */
export function canShareNatively(nav, data) {
  return typeof nav?.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare(data));
}

/**
 * Opens the system share sheet. Never rejects.
 * @param {Pick<Navigator, 'share' | 'canShare'> | undefined} nav  `navigator`, injected
 * @param {ShareLink} data
 * @returns {Promise<ShareOutcome>}  'unsupported' without a share sheet (nothing opens)
 */
export async function shareNatively(nav, data) {
  if (!canShareNatively(nav, data)) return 'unsupported';
  try {
    await nav.share(data);
    return 'shared';
  } catch (err) {
    // Closing the share sheet is the player's choice, not an error, so it is not logged.
    if (err?.name === 'AbortError') return 'cancelled';
    // The caller falls back to copying the link, so a warning is enough here.
    console.warn('Share failed', err);
    return 'failed';
  }
}
