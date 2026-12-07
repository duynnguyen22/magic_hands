import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';
import { MEDIAPIPE } from '../config.js';
import { readWithProgress } from '../utils/readWithProgress.js';

const HAVE_CURRENT_DATA = 2;

/**
 * Adapter around MediaPipe's GestureRecognizer. This is the only module that
 * knows MediaPipe's result format; everything else sees plain HandFrames.
 */
export class HandTracker {
  #recognizer;
  #lastVideoTime = -1;

  /**
   * Loads the WASM runtime and, alongside it, the model (the bigger download, so its progress is shown).
   * Prefers the GPU, falls back to CPU.
   * @param {{ config?: typeof MEDIAPIPE, onProgress?: (ratio: number) => void }} [opts]
   */
  static async create({ config = MEDIAPIPE, onProgress = () => {} } = {}) {
    const [fileset, model] = await Promise.all([
      FilesetResolver.forVisionTasks(config.WASM_URL),
      fetch(config.MODEL_URL).then((response) => readWithProgress(response, onProgress)),
    ]);
    const options = (delegate) => ({
      baseOptions: { modelAssetBuffer: model, delegate },
      runningMode: 'VIDEO',
      numHands: config.NUM_HANDS,
      minHandDetectionConfidence: config.MIN_CONFIDENCE,
      minHandPresenceConfidence: config.MIN_CONFIDENCE,
      minTrackingConfidence: config.MIN_CONFIDENCE,
    });
    try {
      return new HandTracker(await GestureRecognizer.createFromOptions(fileset, options('GPU')));
    } catch (err) {
      console.warn('GPU delegate failed, falling back to CPU', err);
      return new HandTracker(await GestureRecognizer.createFromOptions(fileset, options('CPU')));
    }
  }

  /** Use HandTracker.create() instead. */
  constructor(recognizer) {
    this.#recognizer = recognizer;
  }

  /**
   * Runs recognition on the current video frame.
   * Returns null if the frame isn't ready or was already processed.
   * @param {HTMLVideoElement} video
   * @param {number} now ms, must increase between calls
   * @returns {import('../types.js').HandFrame | null}
   */
  detect(video, now) {
    if (video.readyState < HAVE_CURRENT_DATA || video.currentTime === this.#lastVideoTime) return null;
    this.#lastVideoTime = video.currentTime;
    return toHandFrame(this.#recognizer.recognizeForVideo(video, now), video);
  }

  /**
   * Changes how many hands are followed (setOptions only touches the options given).
   * @param {number} n
   * @returns {Promise<void>}
   */
  async setNumHands(n) {
    await this.#recognizer.setOptions({ numHands: n });
  }
}

/** MediaPipe result → HandFrame. Keys are made unique if both hands get the same label. */
function toHandFrame(result, video) {
  const used = new Set();
  const hands = result.landmarks.map((landmarks, i) => {
    const top = result.gestures[i]?.[0];
    let key = result.handedness[i]?.[0]?.categoryName ?? `hand${i}`;
    if (used.has(key)) key = `${key}${i}`;
    used.add(key);
    return { key, gesture: top?.categoryName ?? 'None', score: top?.score ?? 0, landmarks };
  });
  const aspect = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3;
  return { hands, aspect };
}
