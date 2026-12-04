import { LIGHT } from '../config.js';

/** Rec. 601 luma weights: how bright red, green and blue look to the eye. */
const LUMA_R = 0.299;
const LUMA_G = 0.587;
const LUMA_B = 0.114;
/** RGBA: four bytes per pixel. */
const CHANNELS = 4;

/**
 * Average brightness of RGBA pixels (a canvas's ImageData.data), ignoring alpha.
 * @param {Uint8ClampedArray} rgba
 * @returns {number} 0 (black) … 255 (white)
 */
export function meanLuma(rgba) {
  const pixels = rgba.length / CHANNELS;
  if (pixels === 0) return 0;
  let sum = 0;
  for (let i = 0; i < rgba.length; i += CHANNELS) {
    sum += LUMA_R * rgba[i] + LUMA_G * rgba[i + 1] + LUMA_B * rgba[i + 2];
  }
  return sum / pixels;
}

/**
 * Whether the room is too dark for hand tracking. Two thresholds, so a room right at the edge
 * doesn't make the hint blink on and off.
 * @param {number} luma  from meanLuma
 * @param {boolean} wasDark  the previous answer
 * @param {{ DARK_BELOW: number, LIGHT_ABOVE: number }} [light]
 */
export function isDark(luma, wasDark, light = LIGHT) {
  return wasDark ? luma <= light.LIGHT_ABOVE : luma < light.DARK_BELOW;
}
