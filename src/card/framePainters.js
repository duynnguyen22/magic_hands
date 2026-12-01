/**
 * Border-band painters, one per CardTemplate.frame style. Pure Canvas 2D:
 * every size is relative to the card width so the live overlay and the
 * 1080×1350 export look identical. Randomness is seeded for the same reason.
 * Visual geometry (fractions of the width) stays inline, as in item builders.
 */

/** Band thickness per style, as a fraction of the card width. */
const BAND = Object.freeze({ candy: 0.032, pine: 0.042, confetti: 0.036 });
/** Inner corner radius of the band, as a fraction of the card width. */
const INNER_RADIUS = 0.045;
const BAUBLE_COLORS = Object.freeze(['#e53935', '#ffd54f', '#e1f5fe']);
const CONFETTI_COLORS = Object.freeze(['#ff6f91', '#4dd0e1', '#ffffff', '#81c784']);
const SHADOW = 'rgba(0, 0, 0, 0.45)';

/** Tiny seeded PRNG (mulberry32) so decorations land in the same place every paint. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Path of the band: the whole card minus a rounded inner window. Fill with 'evenodd'. */
function bandPath(ctx, w, h, b) {
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  roundedRectPath(ctx, b, b, w - 2 * b, h - 2 * b, INNER_RADIUS * w);
}

/** Point at fraction t (0..1) along a rectangle inset by `inset` from the card edge. */
function alongBand(t, w, h, inset) {
  const rw = w - 2 * inset;
  const rh = h - 2 * inset;
  let d = (((t % 1) + 1) % 1) * 2 * (rw + rh);
  if (d < rw) return { x: inset + d, y: inset };
  d -= rw;
  if (d < rh) return { x: w - inset, y: inset + d };
  d -= rh;
  if (d < rw) return { x: w - inset - d, y: h - inset };
  return { x: inset, y: h - inset - (d - rw) };
}

/** Fills the band and gives its inner edge a soft shadow so it reads as raised. */
function fillBand(ctx, w, h, b, fill) {
  ctx.save();
  ctx.shadowColor = SHADOW;
  ctx.shadowBlur = 0.02 * w;
  bandPath(ctx, w, h, b);
  ctx.fillStyle = fill;
  ctx.fill('evenodd');
  ctx.restore();
}

/** Thin highlight along the window edge. */
function edgeLine(ctx, w, h, b, color) {
  ctx.save();
  ctx.beginPath();
  roundedRectPath(ctx, b, b, w - 2 * b, h - 2 * b, INNER_RADIUS * w);
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.004 * w;
  ctx.stroke();
  ctx.restore();
}

/** Red-and-white diagonal candy-cane stripes (same colours as the camera panel). */
function paintCandy(ctx, w, h, palette) {
  const b = BAND.candy * w;
  fillBand(ctx, w, h, b, palette.accent);
  ctx.save();
  bandPath(ctx, w, h, b);
  ctx.clip('evenodd');
  ctx.fillStyle = palette.frame;
  const stripe = 0.022 * w;
  for (let x = -h; x < w; x += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + stripe, h);
    ctx.lineTo(x + stripe + h, 0);
    ctx.lineTo(x + h, 0);
    ctx.fill();
  }
  ctx.restore();
  edgeLine(ctx, w, h, b, 'rgba(255, 255, 255, 0.7)');
}

/** Bushy pine garland with baubles and warm fairy lights. */
function paintPine(ctx, w, h, palette) {
  const b = BAND.pine * w;
  fillBand(ctx, w, h, b, palette.frame);
  const rand = seeded(7);
  const needles = 900;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.003 * w;
  for (let i = 0; i < needles; i++) {
    const p = alongBand(i / needles, w, h, b * 0.55);
    const angle = rand() * Math.PI * 2;
    const len = b * (0.3 + rand() * 0.45);
    ctx.strokeStyle = `hsl(${125 + rand() * 25}, ${40 + rand() * 25}%, ${18 + rand() * 22}%)`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(angle) * len, p.y + Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.restore();
  paintBaubles(ctx, w, h, b, palette);
}

function paintBaubles(ctx, w, h, b, palette) {
  const count = 28;
  const colors = [palette.accent, ...BAUBLE_COLORS];
  ctx.save();
  for (let i = 0; i < count; i++) {
    const p = alongBand((i + 0.5) / count, w, h, b * 0.7);
    const r = 0.013 * w;
    ctx.shadowColor = SHADOW;
    ctx.shadowBlur = 0.006 * w;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    const light = alongBand(i / count, w, h, b * 0.3);
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 0.012 * w;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 0.004 * w, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Party band sprinkled with confetti dots and ribbons, a few spilling just inside. */
function paintConfetti(ctx, w, h, palette) {
  const b = BAND.confetti * w;
  fillBand(ctx, w, h, b, palette.frame);
  edgeLine(ctx, w, h, b, palette.accent);
  const rand = seeded(42);
  const pieces = 220;
  const colors = [palette.accent, palette.text, ...CONFETTI_COLORS];
  for (let i = 0; i < pieces; i++) {
    const p = alongBand(rand(), w, h, b * (0.1 + rand() * 1.4));
    const size = (0.006 + rand() * 0.006) * w;
    const isDot = rand() < 0.5;
    const angle = rand() * Math.PI;
    ctx.save();
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.beginPath();
    if (isDot) ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
    else ctx.rect(-size, -size * 0.35, size * 2, size * 0.7);
    ctx.fill();
    ctx.restore();
  }
}

/** Frame style → painter `(ctx, w, h, palette) => void`. */
export const FRAME_PAINTERS = Object.freeze({
  candy: paintCandy,
  pine: paintPine,
  confetti: paintConfetti,
});

