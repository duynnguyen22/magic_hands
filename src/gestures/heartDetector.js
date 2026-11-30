import { HEART } from '../config.js';
import { LM } from './landmarks.js';

const TOP_POINTS = [LM.INDEX_TIP, LM.MIDDLE_TIP, LM.INDEX_DIP];
const BOTTOM_POINTS = [LM.THUMB_TIP, LM.THUMB_IP];

/**
 * Two-hand heart 🫶: the top fingertips of both hands meet, the thumbs meet
 * below them, and the hands sit side by side. Uses the closest pair of points
 * so imperfect hearts still count. Distances are relative to hand size, so it
 * works near or far from the camera. Pure function.
 *
 * @param {import('../types.js').Landmark[]} a  Landmarks of one hand.
 * @param {import('../types.js').Landmark[]} b  Landmarks of the other.
 * @param {number} aspect  Video width / height (x and y are normalized separately).
 * @param {typeof HEART} [opts]
 */
export function isHandHeart(a, b, aspect, opts = HEART) {
  const dist = (p, q) => Math.hypot((p.x - q.x) * aspect, p.y - q.y);

  const closestPair = (ids) => {
    let best = { dist: Infinity, y: 0 };
    for (const i of ids) {
      for (const j of ids) {
        const d = dist(a[i], b[j]);
        if (d < best.dist) best = { dist: d, y: (a[i].y + b[j].y) / 2 };
      }
    }
    return best;
  };

  const handSize = (dist(a[LM.WRIST], a[LM.MIDDLE_MCP]) + dist(b[LM.WRIST], b[LM.MIDDLE_MCP])) / 2;
  const top = closestPair(TOP_POINTS);
  const bottom = closestPair(BOTTOM_POINTS);

  return (
    top.dist < opts.TOUCH * handSize &&
    bottom.dist < opts.TOUCH * handSize &&
    top.y < bottom.y - opts.ABOVE * handSize &&
    Math.abs(a[LM.WRIST].x - b[LM.WRIST].x) * aspect > opts.APART * handSize
  );
}

/** Middle of the heart (between index tips and thumb tips), in normalized image coords. */
export function heartCenter(a, b) {
  const ids = [LM.INDEX_TIP, LM.THUMB_TIP];
  const points = ids.flatMap((i) => [a[i], b[i]]);
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
    y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  };
}
