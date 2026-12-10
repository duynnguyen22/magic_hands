import { CARD } from '../config.js';

const CORE_COLOR = 'rgba(8, 10, 28, 0.95)';           // dark opaque core of each fracture line
const EDGE_COLOR = 'rgba(255, 255, 255, 0.95)';        // bright glassy white edge behind the core
const MAIN_WIDTH_RATIO = 0.008;                        // main crack core width as a fraction of card width
const FORK_WIDTH_SCALE = 0.5;                          // fork width multiplier relative to a main crack
const EDGE_WIDTH_SCALE = 1.9;                          // white edge width multiplier relative to the core
const TIP_WIDTH_RATIO = 0.35;                          // tip width multiplier when tapering along a crack
const IMPACT_SPIKES = 10;                              // radial spikes in the impact starburst
const IMPACT_OUTER_RATIO = 0.036;                      // outer spike radius as a fraction of card width
const IMPACT_ALT_SCALE = 0.72;                         // alternate spike length multiplier for jagged glass
const IMPACT_INNER_RATIO = 0.011;                      // inner valley radius as a fraction of card width
const IMPACT_FILL_COLOR = 'rgba(255, 255, 255, 0.95)'; // bright white fill of the impact starburst
const IMPACT_STROKE_COLOR = 'rgba(8, 10, 28, 0.9)';    // thin dark outline of the impact starburst
const IMPACT_OUTLINE_RATIO = 0.002;                    // starburst outline width as a fraction of card width
const MIN_OUTLINE_PX = 1;                              // minimum pixel width for thin outlines
const FLASH_RING_RADIUS_RATIO = 0.055;                 // impact flash ring radius as a fraction of card width
const FLASH_RING_WIDTH_RATIO = 0.004;                  // impact flash ring stroke width as a fraction of card width
const FLASH_RING_COLOR = 'rgba(255, 255, 255, 0.35)';  // faint white colour of the impact flash ring
const GAP_COLOR = 'rgba(10, 36, 110, 1)';             // darker frame shade filling each broken chip gap
const GAP_RIM_COLOR = 'rgba(255, 255, 255, 0.9)';     // light rim stroke outlining each chip gap
const GAP_RIM_RATIO = 0.0019;                          // light rim width around each chip gap as a fraction of card width (~2 px at 1080)
const CHIP_COLOR = '#f0f4ff';                          // light frame colour filling each falling chip
const CHIP_OUTLINE_COLOR = 'rgba(40, 50, 90, 0.85)';   // thin darker outline around each falling chip
const CHIP_OUTLINE_RATIO = 0.001;                      // outline width on each falling chip as a fraction of card width (~1 px at 1080)
const CHIP_GRAVITY = 0.55;                             // downward acceleration of falling chips (card heights / s²)
const CHIP_SPIN_RAD_S = 3.2;                           // angular speed (rad/s) of a falling chip around its centroid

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

/** Strokes a polyline segment by segment, tapering width from base toward the tip. */
function strokeTapered(ctx, pts, baseWidth) {
  const count = pts.length - 1;
  for (let i = 0; i < count; i += 1) {
    const t = (i + 1) / count; // reaches 1 on the last segment so the tip honours TIP_WIDTH_RATIO
    ctx.lineWidth = baseWidth * (1 - (1 - TIP_WIDTH_RATIO) * t);
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.stroke();
  }
}

/** Paints main fracture lines and thinner forks: bright glassy white edge behind a dark core. */
function paintLines(ctx, w, h, lines, progress) {
  if (!lines.length || progress <= 0) return;
  const origin = lines[0]?.[0];
  const entries = [];
  for (const line of lines) {
    const pts = clipPolyline(line, w, h, progress);
    if (pts.length < 2) continue;
    const isFork = Boolean(origin && (line[0].x !== origin.x || line[0].y !== origin.y));
    const width = MAIN_WIDTH_RATIO * w * (isFork ? FORK_WIDTH_SCALE : 1);
    entries.push({ pts, width });
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = EDGE_COLOR;
  for (const { pts, width } of entries) strokeTapered(ctx, pts, width * EDGE_WIDTH_SCALE);
  ctx.strokeStyle = CORE_COLOR;
  for (const { pts, width } of entries) strokeTapered(ctx, pts, width);
}

/** Paints a faint white flash ring and jagged radial starburst at the crack impact origin. */
function paintImpact(ctx, w, h, origin) {
  if (!origin) return;
  const ox = origin.x * w;
  const oy = origin.y * h;
  ctx.beginPath();
  ctx.arc(ox, oy, FLASH_RING_RADIUS_RATIO * w, 0, Math.PI * 2);
  ctx.strokeStyle = FLASH_RING_COLOR;
  ctx.lineWidth = Math.max(MIN_OUTLINE_PX, FLASH_RING_WIDTH_RATIO * w);
  ctx.stroke();
  const outer = IMPACT_OUTER_RATIO * w;
  const inner = IMPACT_INNER_RATIO * w;
  const vertices = IMPACT_SPIKES * 2;
  ctx.beginPath();
  for (let k = 0; k < vertices; k += 1) {
    const angle = (k * Math.PI) / IMPACT_SPIKES;
    const radius = k % 2 === 0 ? outer * (k % 4 === 0 ? 1 : IMPACT_ALT_SCALE) : inner;
    const x = ox + Math.cos(angle) * radius;
    const y = oy + Math.sin(angle) * radius;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.fillStyle = IMPACT_FILL_COLOR;
  ctx.fill();
  ctx.strokeStyle = IMPACT_STROKE_COLOR;
  ctx.lineWidth = Math.max(MIN_OUTLINE_PX, IMPACT_OUTLINE_RATIO * w);
  ctx.stroke();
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
function paintFallingChip(ctx, pts, fallS, durationS, index, w, h) {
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
  ctx.strokeStyle = CHIP_OUTLINE_COLOR;
  ctx.lineWidth = Math.max(MIN_OUTLINE_PX, CHIP_OUTLINE_RATIO * w);
  ctx.stroke();
  ctx.restore();
}

/** Paints the chipped gap for every chip and, while still falling, the detached chip itself. */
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
    ctx.strokeStyle = GAP_RIM_COLOR;
    ctx.lineWidth = Math.max(MIN_OUTLINE_PX, GAP_RIM_RATIO * w);
    ctx.stroke();
    if (falling) paintFallingChip(ctx, pts, fallS, durationS, i, w, h);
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
  if (state.progress > 0) paintImpact(ctx, w, h, pattern.lines[0]?.[0]);
  paintChips(ctx, w, h, pattern.chips, state.fallS);
  ctx.restore();
}
