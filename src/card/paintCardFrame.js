import { FRAME_PAINTERS } from './framePainters.js';
import { crackPattern } from './crackPattern.js';
import { paintCrack } from './paintCrack.js';

/**
 * Card decoration painter shared by the live overlay and the PNG export.
 * Layout (fractions of the card): title in the top band (y < 0.12, above the
 * face zone), name · date ribbon on the bottom edge (y ≈ 0.955–0.99). Only the
 * thin border band touches the sides of the face zone.
 */

const FONT_FAMILY = '"Fredoka", sans-serif';
/** Title box: centre y and the max size/width it may use, as fractions of the card. */
const TITLE = Object.freeze({ CENTER_Y: 0.07, MAX_SIZE: 0.082, MAX_WIDTH: 0.8, SCRIM_END_Y: 0.12 });
/** Bottom ribbon: centre y (of h), height, font size, padding and max width (of w). */
const RIBBON = Object.freeze({ CENTER_Y: 0.973, HEIGHT: 0.045, FONT: 0.028, PAD: 0.035, MAX_WIDTH: 0.62 });
/** The crack's fixed pattern, built once and never mutated (a constant, not module state). */
const CRACK_PATTERN = crackPattern();
const SCRIM = 'rgba(5, 6, 26, 0.38)';
const TEXT_SHADOW = 'rgba(0, 0, 0, 0.5)';

/**
 * Paints the template's frame, optional title and the name/date ribbon
 * onto a transparent canvas of size w × h (any scale; 4:5 expected).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w canvas px
 * @param {number} h canvas px
 * @param {import('./templates.js').CardTemplate} template
 * @param {{ title?: string, name?: string, date?: string, showTitle?: boolean, titleOffset?: number,
 *   crack?: import('./crackPattern.js').CrackState | null }} [text]
 *   `titleOffset` moves the title down by this fraction of h (negative = up), for the live drop-in;
 *   the export leaves it at 0, the title's resting place.
 *   `crack` (a Surprise! card after the impact) paints the crack over the frame band, under title and ribbon
 */
export function paintCardFrame(ctx, w, h, template, {
  title = template.title, name = '', date = '', showTitle = false, titleOffset = 0, crack = null,
} = {}) {
  const paintBand = FRAME_PAINTERS[template.frame];
  if (!paintBand) throw new Error(`Unknown card frame style: ${template.frame}`);
  if (showTitle) paintScrim(ctx, w, h);
  paintBand(ctx, w, h, template.palette);
  if (crack) paintCrack(ctx, w, h, CRACK_PATTERN, crack);
  if (showTitle && title) paintTitle(ctx, w, h, title, template.palette, titleOffset);
  const ribbon = [name, date].filter(Boolean).join('  ·  ');
  if (ribbon) paintRibbon(ctx, w, h, ribbon, template.palette);
}

/** Soft dark fade under the title so it reads on any camera image. Stops above the face zone. */
function paintScrim(ctx, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, 0, TITLE.SCRIM_END_Y * h);
  gradient.addColorStop(0, SCRIM);
  gradient.addColorStop(1, 'rgba(5, 6, 26, 0)');
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, TITLE.SCRIM_END_Y * h);
  ctx.restore();
}

/** Largest font size ≤ maxPx at which `text` fits in maxWidth px. Sets ctx.font. */
function fitFont(ctx, text, weight, maxPx, maxWidth) {
  ctx.font = `${weight} ${maxPx}px ${FONT_FAMILY}`;
  const width = ctx.measureText(text).width;
  const size = width > maxWidth ? maxPx * (maxWidth / width) : maxPx;
  ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
  return size;
}

function paintTitle(ctx, w, h, title, palette, offset) {
  ctx.save();
  const size = fitFont(ctx, title, 700, TITLE.MAX_SIZE * w, TITLE.MAX_WIDTH * w);
  const x = w / 2;
  const y = (TITLE.CENTER_Y + offset) * h;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.shadowColor = TEXT_SHADOW;
  ctx.shadowBlur = size * 0.25;
  ctx.shadowOffsetY = size * 0.06;
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = palette.frame;
  ctx.strokeText(title, x, y);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = palette.title;
  ctx.fillText(title, x, y);
  ctx.restore();
}

/** Capsule shape (fully rounded ends); arcs instead of roundRect for older Safari. */
function pillPath(ctx, x, y, w, h) {
  const r = h / 2;
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + r, r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.closePath();
}

function paintRibbon(ctx, w, h, text, palette) {
  ctx.save();
  const pad = RIBBON.PAD * w;
  fitFont(ctx, text, 600, RIBBON.FONT * w, RIBBON.MAX_WIDTH * w - 2 * pad);
  const ribbonW = ctx.measureText(text).width + 2 * pad;
  const ribbonH = RIBBON.HEIGHT * w;
  const cy = RIBBON.CENTER_Y * h;
  ctx.beginPath();
  pillPath(ctx, (w - ribbonW) / 2, cy - ribbonH / 2, ribbonW, ribbonH);
  ctx.shadowColor = TEXT_SHADOW;
  ctx.shadowBlur = 0.012 * w;
  ctx.fillStyle = palette.frame;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 0.003 * w;
  ctx.strokeStyle = palette.accent;
  ctx.stroke();
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, cy);
  ctx.restore();
}
