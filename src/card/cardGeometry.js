import { CARD } from '../config.js';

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
 * Source rect in raw (unmirrored) video pixels that appears inside `rect`
 * when the video fills the view with `object-fit: cover` and is mirrored.
 * @param {{videoW:number,videoH:number,viewW:number,viewH:number,rect:{x:number,y:number,w:number,h:number}}} o
 * @returns {{sx:number,sy:number,sw:number,sh:number}}
 */
export function videoCropForRect({ videoW, videoH, viewW, viewH, rect }) {
  const scale = Math.max(viewW / videoW, viewH / videoH);
  const offsetX = (viewW - videoW * scale) / 2;
  const offsetY = (viewH - videoH * scale) / 2;
  // The screen shows the mirrored video, so un-mirror the rect's x first.
  const unmirroredX = viewW - rect.x - rect.w;
  return {
    sx: (unmirroredX - offsetX) / scale,
    sy: (rect.y - offsetY) / scale,
    sw: rect.w / scale,
    sh: rect.h / scale,
  };
}
