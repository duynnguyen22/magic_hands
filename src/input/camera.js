import { CAMERA } from '../config.js';

/**
 * Asks for the front camera and plays it into the video element.
 * Throws a readable error when the camera API isn't available.
 * @param {HTMLVideoElement} video
 * @returns {Promise<MediaStream>}
 */
export async function startCamera(video, { width, height } = { width: CAMERA.WIDTH, height: CAMERA.HEIGHT }) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API unavailable. Open this page via http://localhost (not file://).');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: width }, height: { ideal: height }, facingMode: 'user' },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  return stream;
}
