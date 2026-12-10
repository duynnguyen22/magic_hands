import { CARD } from '../config.js';

/** Dark core colour of each glass fracture line. */
const CORE_COLOR = 'rgba(10, 12, 30, 0.85)';
/** Specular light edge colour drawn slightly offset for a glassy highlight. */
const HIGHLIGHT_COLOR = 'rgba(255, 255, 255, 0.55)';
/** Main crack line width as a fraction of the card width. */
const MAIN_WIDTH_RATIO = 0.004;
/** Fork line width multiplier relative to a main crack line. */
const FORK_WIDTH_SCALE = 0.6;
/** Highlight stroke width multiplier relative to its dark core line. */
const HIGHLIGHT_WIDTH_SCALE = 0.5;
/** Pixel offset (x and y) of the light highlight edge from the dark core. */
const HIGHLIGHT_OFFSET_PX = 1;
/** Dark gap fill left on the border where each chip breaks away. */
const GAP_COLOR = 'rgba(5, 6, 26, 0.9)';
/** Light frame colour used to fill each falling border chip. */
const CHIP_COLOR = '#f0f4ff';
/** Downward acceleration of falling chips, in card heights per second squared. */
const CHIP_GRAVITY = 0.55;
/** Angular speed (rad/s) of a falling chip spinning around its centroid. */
const CHIP_SPIN_RAD_S = 3.2;

/** Converts a card-space polyline to canvas px and trims it to `progress` (0..1) of its total length. */
function clipPolyline(points, w, h, progress) {
  if (points.length < 2 || progress <= 0) return [];
  const pts = points.map((p) => ({ x: p.x * w, y: p.y * h }));
  if (progress >= 1) return pts;
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  if (total <= 0) return [];
  let remaining = total * progress;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (remaining >= seg) {
      out.push(b);
      remaining -= seg;
    } else {
      const t = seg > 0 ? remaining / seg : 0;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      break;
    }
  }
  return out;
}

/** Traces a polyline path on `ctx`, optionally shifted by `offset` px in x and y. */
function tracePolyline(ctx, pts, offset = 0) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x + offset, pts[0].y + offset);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x + offset, pts[i].y + offset);
  }
}

/** Paints main fracture lines and thinner forks with a dark core and offset glassy highlight. */
function paintLines(ctx, w, h, lines, progress) {
  if (!lines.length || progress <= 0) return;
  const origin = lines[0]?.[0];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const line of lines) {
    const clipped = clipPolyline(line, w, h, progress);
    if (clipped.length < 2) continue;
    const isFork = Boolean(origin && (line[0].x !== origin.x || line[0].y !== origin.y));
    const width = MAIN_WIDTH_RATIO * w * (isFork ? FORK_WIDTH_SCALE : 1);
    tracePolyline(ctx, clipped, 0);
    ctx.strokeStyle = CORE_COLOR;
    ctx.lineWidth = width;
    ctx.stroke();
    tracePolyline(ctx, clipped, HIGHLIGHT_OFFSET_PX);
    ctx.strokeStyle = HIGHLIGHT_COLOR;
    ctx.lineWidth = width * HIGHLIGHT_WIDTH_SCALE;
    ctx.stroke();
  }
}

/** Traces a closed polygon path from canvas-space points. */
function tracePolygon(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

/** Paints a single detached chip falling under gravity, spinning around its centroid and fading out. */
function paintFallingChip(ctx, pts, fallS, durationS, index, h) {
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;
  const t = Math.max(0, fallS);
  const dy = CHIP_GRAVITY * h * t * t;
  const angle = (index % 2 === 0 ? 1 : -1) * CHIP_SPIN_RAD_S * t;
  const alpha = Math.max(0, 1 - t / durationS);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy + dy);
  ctx.rotate(angle);
  ctx.translate(-cx, -cy);
  tracePolygon(ctx, pts);
  ctx.fillStyle = CHIP_COLOR;
  ctx.fill();
  ctx.restore();
}

/** Paints the dark gap for every chip and, while still falling, the detached chip itself. */
function paintChips(ctx, w, h, chips, fallS) {
  const durationS = CARD.SCARE.CRACK.CHIP_FALL_S;
  const falling = fallS < durationS;
  for (let i = 0; i < chips.length; i += 1) {
    const chip = chips[i];
    if (chip.length < 3) continue;
    const pts = chip.map((p) => ({ x: p.x * w, y: p.y * h }));
    tracePolygon(ctx, pts);
    ctx.fillStyle = GAP_COLOR;
    ctx.fill();
    if (falling) paintFallingChip(ctx, pts, fallS, durationS, i, h);
  }
}

/**
 * Paints a glass crack and falling border chips onto a Canvas 2D card.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w canvas width in px
 * @param {number} h canvas height in px
 * @param {import('./crackPattern.js').CrackPattern} pattern lines and chips in card space (0..1)
 * @param {import('./crackPattern.js').CrackState} state growth progress (0..1) and seconds since impact
 */
export function paintCrack(ctx, w, h, pattern, state) {
  ctx.save();
  paintLines(ctx, w, h, pattern.lines, state.progress);
  paintChips(ctx, w, h, pattern.chips, state.fallS);
  ctx.restore();
}
