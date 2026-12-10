import { DrawingUtils, GestureRecognizer } from '@mediapipe/tasks-vision';

const STYLE = {
  bones: { color: '#2a9d8f', lineWidth: 4 },
  joints: { color: '#e63946', lineWidth: 1, radius: 3 },
};

/** Draws the tracked hand skeletons over the camera preview. */
export class HandOverlay {
  #canvas;
  #video;
  #ctx;
  #drawer;

  /** @param {HTMLCanvasElement} canvas  @param {HTMLVideoElement} video */
  constructor(canvas, video) {
    this.#canvas = canvas;
    this.#video = video;
    this.#ctx = canvas.getContext('2d');
    this.#drawer = new DrawingUtils(this.#ctx);
  }

  /** @param {import('../types.js').HandFrame} frame */
  draw(frame) {
    const { videoWidth, videoHeight } = this.#video;
    if (this.#canvas.width !== videoWidth || this.#canvas.height !== videoHeight) {
      this.#canvas.width = videoWidth;
      this.#canvas.height = videoHeight;
    }
    this.#ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    for (const hand of frame.hands) {
      this.#drawer.drawConnectors(hand.landmarks, GestureRecognizer.HAND_CONNECTIONS, STYLE.bones);
      this.#drawer.drawLandmarks(hand.landmarks, STYLE.joints);
    }
  }
}
