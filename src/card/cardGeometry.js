import { CARD } from '../config.js';
import { clamp } from '../utils/math.js';

/**
 * Largest centred rect of the given aspect (w / h) inside a view.
 * @param {number} viewW CSS px
 * @param {number} viewH CSS px
 * @param {number} [aspect]
 * @returns {{x:number,y:number,w:number,h:number}} CSS px
 */
export function fitRect(viewW, viewH, aspect = CARD.ASPECT) {
  const isViewWider = viewW / viewH > aspect;
  const w = isViewWider ? viewH * aspect : viewW;
  const h = isViewWider ? viewH : viewW / aspect;
  return { x: (viewW - w) / 2, y: (viewH - h) / 2, w, h };
}

/**
 * Card space (0..1) to CSS px.
 * @param {{x:number,y:number}} p
 * @param {{x:number,y:number,w:number,h:number}} rect
 * @returns {{x:number,y:number}}
 */
export function cardToScreen(p, rect) {
  return { x: rect.x + p.x * rect.w, y: rect.y + p.y * rect.h };
}

/**
 * Where a video of videoW × videoH sits when it fills a viewW × viewH view
 * with `object-fit: cover`: its scale and the (≤ 0) offset of its top-left corner.
 */
function coverLayout({ videoW, videoH, viewW, viewH }) {
  const scale = Math.max(viewW / videoW, viewH / videoH);
  return { scale, offsetX: (viewW - videoW * scale) / 2, offsetY: (viewH - videoH * scale) / 2 };
}

/**
 * Source rect in raw (unmirrored) video pixels that appears inside `rect`
 * when the video fills the view with `object-fit: cover` and is mirrored.
 * @param {{videoW:number,videoH:number,viewW:number,viewH:number,rect:{x:number,y:number,w:number,h:number}}} o
 * @returns {{sx:number,sy:number,sw:number,sh:number}}
 */
export function videoCropForRect({ videoW, videoH, viewW, viewH, rect }) {
  const { scale, offsetX, offsetY } = coverLayout({ videoW, videoH, viewW, viewH });
  // The screen shows the mirrored video, so un-mirror the rect's x first.
  const unmirroredX = viewW - rect.x - rect.w;
  return {
    sx: (unmirroredX - offsetX) / scale,
    sy: (rect.y - offsetY) / scale,
    sw: rect.w / scale,
    sh: rect.h / scale,
  };
}

/**
 * Camera-image point → where it shows on screen when the camera fills the
 * view with `object-fit: cover` and is mirrored like a selfie.
 * @param {import('../types.js').NormPoint} p  0..1 in the raw (unmirrored) camera image
 * @param {{videoW:number,videoH:number,viewW:number,viewH:number}} o  video px and view CSS px
 * @returns {{x:number,y:number}} 0..1 of the view, origin top-left, already mirrored
 */
export function coverToView(p, o) {
  const { scale, offsetX, offsetY } = coverLayout(o);
  const unmirroredX = offsetX + p.x * o.videoW * scale;
  return { x: 1 - unmirroredX / o.viewW, y: (offsetY + p.y * o.videoH * scale) / o.viewH };
}

/**
 * Trims a drawImage source rect to the source's bounds. Rounding (e.g. a
 * fractional devicePixelRatio) can push it a fraction of a pixel past an
 * edge, and some browsers (older Safari) then draw nothing at all.
 * @param {{sx:number,sy:number,sw:number,sh:number}} r
 * @param {number} srcW source width in px
 * @param {number} srcH source height in px
 * @returns {{sx:number,sy:number,sw:number,sh:number}}
 */
export function clampSourceRect({ sx, sy, sw, sh }, srcW, srcH) {
  const x0 = clamp(sx, 0, srcW);
  const y0 = clamp(sy, 0, srcH);
  return { sx: x0, sy: y0, sw: clamp(sx + sw, 0, srcW) - x0, sh: clamp(sy + sh, 0, srcH) - y0 };
}
