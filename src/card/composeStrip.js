import { CARD } from '../config.js';

const FONT_FAMILY = '"Fredoka", sans-serif';
/** Footer text sizes and baselines, as shares of the footer's height. */
const TITLE_SIZE = 0.3;
const TITLE_Y = 0.42;
const LINE_SIZE = 0.17;
const LINE_Y = 0.78;
const TEXT_MAX_WIDTH = 0.9; // share of the strip width a footer line may take
const FRAME_RADIUS = 14; // px, rounded photo corners
const SEPARATOR = ' · ';

/**
 * Where each photo and the footer go on the strip. Pure.
 * @param {number} frames  how many photos
 * @param {{ WIDTH: number, HEIGHT: number }} photo  one photo's full size (4:5)
 * @param {{ FRAME_WIDTH: number, PAD: number, GAP: number, FOOTER: number }} [strip]
 * @returns {{ width: number, height: number, frames: { x: number, y: number, w: number, h: number }[],
 *   footer: { y: number, h: number } }}
 */
export function stripLayout(frames, photo, strip = CARD.STRIP) {
  const w = strip.FRAME_WIDTH;
  const h = Math.round(w * (photo.HEIGHT / photo.WIDTH));
  const boxes = Array.from({ length: frames }, (_, i) => ({ x: strip.PAD, y: strip.PAD + i * (h + strip.GAP), w, h }));
  const photosEnd = strip.PAD + frames * h + (frames - 1) * strip.GAP;
  return { width: w + 2 * strip.PAD, height: photosEnd + strip.FOOTER, frames: boxes, footer: { y: photosEnd, h: strip.FOOTER } };
}

/**
 * The photobooth strip: the scare's frames stacked on the card's frame colour, the card's title and the name/date
 * underneath.
 * @param {HTMLCanvasElement[]} photos  frameless photos (composeCard with paintFrame: false), in strip order
 * @param {import('./templates.js').CardTemplate} template
 * @param {{ name?: string, date?: string, createCanvas: (w: number, h: number) => HTMLCanvasElement }} opts
 * @returns {HTMLCanvasElement}
 */
export function composeStrip(photos, template, { name = '', date = '', createCanvas }) {
  const layout = stripLayout(photos.length, { WIDTH: CARD.WIDTH, HEIGHT: CARD.HEIGHT });
  const canvas = createCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = template.palette.frame;
  ctx.fillRect(0, 0, layout.width, layout.height);
  photos.forEach((photo, i) => paintPhoto(ctx, photo, layout.frames[i]));
  paintFooter(ctx, layout, template, [name, date].filter(Boolean).join(SEPARATOR));
  return canvas;
}

function paintPhoto(ctx, photo, { x, y, w, h }) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, FRAME_RADIUS);
  ctx.clip();
  ctx.drawImage(photo, x, y, w, h);
  ctx.restore();
}

function paintFooter(ctx, { width, footer }, template, line) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = template.palette.title;
  ctx.font = `700 ${Math.round(footer.h * TITLE_SIZE)}px ${FONT_FAMILY}`;
  ctx.fillText(template.title, width / 2, footer.y + footer.h * TITLE_Y, width * TEXT_MAX_WIDTH);
  if (line) {
    ctx.fillStyle = template.palette.text;
    ctx.font = `600 ${Math.round(footer.h * LINE_SIZE)}px ${FONT_FAMILY}`;
    ctx.fillText(line, width / 2, footer.y + footer.h * LINE_Y, width * TEXT_MAX_WIDTH);
  }
  ctx.restore();
}
