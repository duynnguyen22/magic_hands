/**
 * The Surprise! finale's timeline after the snowman goes still: the photobooth strip's snapshots, the lunge, the crack at
 * its peak, and the photo at the player's reaction (which is also the strip's last frame). Pure.
 * @typedef {{ atS: number, kind: 'snap' | 'lunge' | 'crack' | 'capture', index?: number }} ScareBeat  `atS`: scare time
 *   (s); `index`: a snap's place in the strip
 */

/** Snapshots taken before the capture; the capture photo is the strip's last frame. */
export const STRIP_SNAPS = 3;
/** The lunge's midpoint, as a share of its length: the strip's "it's coming" frame. */
const MID_LUNGE = 0.5;

/**
 * The beats in the order they fire (ties keep this order: the impact snap comes after the crack it shows).
 * @param {number} lungeAtS  scare time the lunge starts
 * @param {{ LUNGE_S: number, REACT_S: number, STRIP_LEAD_S: number }} scare  CARD.SCARE timings
 * @returns {ScareBeat[]}
 */
export function scareBeats(lungeAtS, { LUNGE_S, REACT_S, STRIP_LEAD_S }) {
  const peakS = lungeAtS + LUNGE_S;
  const beats = [
    { atS: Math.max(0, lungeAtS - STRIP_LEAD_S), kind: 'snap', index: 0 },
    { atS: lungeAtS, kind: 'lunge' },
    { atS: lungeAtS + LUNGE_S * MID_LUNGE, kind: 'snap', index: 1 },
    { atS: peakS, kind: 'crack' },
    { atS: peakS, kind: 'snap', index: 2 },
    { atS: peakS + REACT_S, kind: 'capture' },
  ];
  // A stable sort: beats at the same moment keep the order above.
  return beats.map((beat, order) => ({ beat, order }))
    .sort((a, b) => a.beat.atS - b.beat.atS || a.order - b.order)
    .map(({ beat }) => beat);
}
