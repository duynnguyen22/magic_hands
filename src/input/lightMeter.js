import { LIGHT } from '../config.js';
import { meanLuma } from './lightLevel.js';

/** HTMLMediaElement.HAVE_CURRENT_DATA: the video has a frame to draw. */
const HAVE_CURRENT_DATA = 2;

/**
 * Measures the room's brightness from the camera: draws the video into a tiny canvas at most once
 * per LIGHT.SAMPLE_MS and averages it. Cheap enough to run on the frame loop.
 * @param {{ video: HTMLVideoElement, canvas: HTMLCanvasElement, light?: typeof LIGHT }} opts
 * @returns {{ read: (now: number) => number | null }}  the latest luma (0..255), null before the first sample
 */
export function createLightMeter({ video, canvas, light = LIGHT }) {
  canvas.width = light.SAMPLE_W;
  canvas.height = light.SAMPLE_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let sampledAt = -Infinity;
  let luma = null;
  return {
    read(now) {
      if (now - sampledAt < light.SAMPLE_MS || video.readyState < HAVE_CURRENT_DATA) return luma;
      sampledAt = now;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      luma = meanLuma(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
      return luma;
    },
  };
}
