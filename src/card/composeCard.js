import { CARD } from '../config.js';
import { clampSourceRect, videoCropForRect } from './cardGeometry.js';
import { paintCardFrame } from './paintCardFrame.js';

/** Night-sky stops, same colours as the `body` gradient in style.css. */
const NIGHT_STOPS = Object.freeze([[0, '#2b3f73'], [0.45, '#131a3a'], [1, '#05061a']]);
/** Gradient centre sits below the card, like the CSS `50% 120%`. */
const NIGHT_CENTER_Y = 1.2;

/**
 * Default canvas factory (browser).
 * @param {number} w
 * @param {number} h
 * @returns {HTMLCanvasElement}
 */
function defaultCreateCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function paintNight(ctx, w, h) {
  const radius = Math.hypot(w / 2, h * NIGHT_CENTER_Y);
  const grad = ctx.createRadialGradient(w / 2, h * NIGHT_CENTER_Y, 0, w / 2, h * NIGHT_CENTER_Y, radius);
  for (const [stop, color] of NIGHT_STOPS) grad.addColorStop(stop, color);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function paintMirroredVideo(ctx, video, view, rect, w, h) {
  const { videoWidth: videoW, videoHeight: videoH } = video;
  const crop = videoCropForRect({ videoW, videoH, viewW: view.w, viewH: view.h, rect });
  const { sx, sy, sw, sh } = clampSourceRect(crop, videoW, videoH);
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1); // match the mirrored selfie view the player saw
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  ctx.restore();
}

/** The card rect of the WebGL canvas (CSS px × dpr = canvas px), kept inside the canvas. */
function paintScene(ctx, sceneCanvas, rect, dpr, w, h) {
  const crop = { sx: rect.x * dpr, sy: rect.y * dpr, sw: rect.w * dpr, sh: rect.h * dpr };
  const { sx, sy, sw, sh } = clampSourceRect(crop, sceneCanvas.width, sceneCanvas.height);
  ctx.drawImage(sceneCanvas, sx, sy, sw, sh, 0, 0, w, h);
}

/**
 * Compose the final card image: camera (or night gradient), 3D scene, frame.
 * @param {object} o
 * @param {HTMLVideoElement|null} o.video null (or no metadata yet) uses the night gradient
 * @param {HTMLCanvasElement} o.sceneCanvas transparent WebGL canvas
 * @param {{x:number,y:number,w:number,h:number}} o.rect card rect in CSS px
 * @param {{w:number,h:number,dpr:number}} o.view viewport CSS size and renderer pixel ratio
 * @param {import('./templates.js').CardTemplate} o.template
 * @param {string} [o.name] already sanitized
 * @param {string} [o.date] already formatted
 * @param {boolean} [o.paintFrame] false leaves the frame off, so it can be re-painted later (see frameCard)
 * @param {{WIDTH:number,HEIGHT:number}} [o.size]
 * @param {(w:number,h:number)=>HTMLCanvasElement} [o.createCanvas]
 * @returns {HTMLCanvasElement}
 */
export function composeCard({
  video, sceneCanvas, rect, view, template, name = '', date = '', paintFrame = true,
  size = CARD, createCanvas = defaultCreateCanvas,
}) {
  const { WIDTH: w, HEIGHT: h } = size;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (video && video.videoWidth > 0) paintMirroredVideo(ctx, video, view, rect, w, h);
  else paintNight(ctx, w, h);
  paintScene(ctx, sceneCanvas, rect, view.dpr, w, h);
  if (paintFrame) paintCardFrame(ctx, w, h, template, { name, date, showTitle: true });
  return canvas;
}

/**
 * A new canvas: a frameless card (from composeCard with paintFrame: false)
 * plus the frame, title and name/date ribbon. Used to re-letter the card
 * when the name changes, without retaking the photo.
 * @param {HTMLCanvasElement} base
 * @param {import('./templates.js').CardTemplate} template
 * @param {{ name?: string, date?: string, crack?: import('./crackPattern.js').CrackState | null,
 *   createCanvas?: (w:number,h:number)=>HTMLCanvasElement }} [text]  `crack` keeps the Surprise! crack in the photo
 * @returns {HTMLCanvasElement}
 */
export function frameCard(base, template, { name = '', date = '', crack = null, createCanvas = defaultCreateCanvas } = {}) {
  const canvas = createCanvas(base.width, base.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(base, 0, 0);
  paintCardFrame(ctx, canvas.width, canvas.height, template, { name, date, showTitle: true, crack });
  return canvas;
}
